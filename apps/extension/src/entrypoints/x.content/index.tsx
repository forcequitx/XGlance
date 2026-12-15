import type { TokenCheck, TokenCheckError, TokenCheckRequestItem } from '@xglance/shared/api';
import { USD, type Money } from '@xglance/shared/format';
import { render } from 'preact';

import { TokenCheckCard, type CardState } from '@/components/token-check/TokenCheckCard';
import { ITEMS_PER_MESSAGE } from '@/lib/config';
import { sendMessage } from '@/lib/messages';
import { loadMoney } from '@/lib/money';
import { loadSettings, watchSettings, type Settings } from '@/lib/storage';
import { tokenLogo } from '@/lib/token-logo';
import cssText from '@/styles/x-inject.css?inline';
import { checkAnchor, readPost } from '@/x-dom/post';
import { ARTICLE } from '@/x-dom/selectors';
import { readXTheme } from '@/x-dom/theme';

/** The page is scanned at most this often: the first change starts the wait, and changes during it join that scan. */
const SCAN_THROTTLE_MS = 200;
/** Posts that come into view within this wait go to the API in one message. */
const FLUSH_DELAY_MS = 120;
/** Posts start loading this far before they scroll into view. */
const PRELOAD_MARGIN = '800px 0px';
/** A check that failed for a passing reason is asked again after this long, while its post is near the screen. It is longer
than the API's one-minute limit windows, so a retry is not refused again by the same window. */
const RETRY_DELAY_MS = 65_000;
const MAX_ATTEMPTS = 3;
/** The background caches exchange rates for 30 minutes, so an open tab asks again as often. */
const MONEY_REFRESH_MS = 30 * 60_000;
const RETRYABLE: ReadonlySet<TokenCheckError> = new Set(['upstream-busy', 'upstream-unavailable']);

/** One post on the page and the token checks shown under it, one per token. */
interface Slot {
  article: HTMLElement;
  postId: string;
  /** The element added to the post, and the root inside its shadow tree that the cards render into. */
  host: HTMLElement;
  root: HTMLElement;
  /** The tokens asked about and what each card shows, in the same order. */
  items: TokenCheckRequestItem[];
  states: CardState[];
  /** True once the checks were queued, so scrolling past again does not ask twice. */
  requested: boolean;
  attempts: number;
}

/** The check with `image` as its logo. On X a check first has none and shows its letter, because X's page policy blocks
CoinGecko's image hosts; the logo comes later as a data URL. */
function withLogo(check: TokenCheck, image: string | null): TokenCheck {
  return { ...check, token: { ...check.token, image }, origin: { ...check.origin, listed: check.origin.listed && { ...check.origin.listed, image } } };
}

export default defineContentScript({
  matches: ['https://x.com/*'],
  runAt: 'document_idle',
  /** The card styles go into each card's shadow root (createHost), never into X's page. */
  cssInjectionMode: 'manual',

  async main(ctx) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(cssText);
    for (const [family, file, weight] of [['Figtree', '/fonts/Figtree-Variable.woff2', '300 900'], ['Outfit', '/fonts/Outfit-Variable.woff2', '100 900']] as const) {
      const font = new FontFace(family, `url("${browser.runtime.getURL(file)}") format("woff2")`, { weight, style: 'normal' });
      document.fonts.add(font);
      /** A font that fails to load leaves the card on the system fonts in `--font`. */
      font.load().catch(() => undefined);
    }

    let settings: Settings = await loadSettings();
    let money: Money = USD;
    let theme = readXTheme();
    const slots = new Map<HTMLElement, Slot>();
    const queue = new Set<Slot>();
    let flushTimer: number | undefined;
    let flushing = false;

    /** A rate that arrives after the currency changed again is ignored. */
    async function refreshMoney() {
      const { currency } = settings;
      const loaded = await loadMoney(currency);
      if (currency === settings.currency) money = loaded;
    }

    /** A shadow-root host isolated from X's styles. Clicks and key presses inside never reach X, which opens the post on both. */
    function createHost(): { host: HTMLElement; root: HTMLElement } {
      const host = document.createElement('xglance-card');
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.adoptedStyleSheets = [sheet];
      const root = document.createElement('div');
      shadow.append(root);
      for (const type of ['click', 'keydown']) host.addEventListener(type, (e) => e.stopPropagation());
      return { host, root };
    }

    function paint(slot: Slot) {
      /** A post whose addresses are all no token, such as wallets, shows no card, so its host takes no room either. */
      slot.host.style.display = slot.states.every((state) => state.status === 'error' && state.error === 'token-not-found') ? 'none' : '';
      slot.root.className = 'xg stack';
      slot.root.dataset.theme = theme;
      slot.root.dataset.colors = settings.directionColors;
      render(
        <>
          {slot.states.map((state) => (
            <TokenCheckCard key={state.mint} state={state} money={money} startOpen={settings.startExpanded} />
          ))}
        </>,
        slot.root,
      );
    }

    const paintAll = () => slots.forEach((slot) => paint(slot));

    /** Unmounts a slot's cards and forgets it, so posts X drops from the page are not kept in memory. */
    function dropSlot(slot: Slot) {
      render(null, slot.root);
      slot.host.remove();
      viewportObserver.unobserve(slot.article);
      queue.delete(slot);
      slots.delete(slot.article);
    }

    /** Gives one ready card its logo once the background has inlined it as a data URL, then repaints. */
    function loadLogo(slot: Slot, index: number, url: string | null) {
      if (!url) return;
      void sendMessage('inlineLogo', url)
        .catch(() => null)
        .then((image) => {
          const state = slot.states[index];
          if (!image || !ctx.isValid || state?.status !== 'ready') return;
          slot.states[index] = { ...state, check: withLogo(state.check, image) };
          if (slot.host.isConnected) paint(slot);
        });
    }

    /** Asks for a slot again later when one of its checks failed for a passing reason, up to MAX_ATTEMPTS. */
    function retryLater(slot: Slot) {
      if (slot.attempts >= MAX_ATTEMPTS || !slot.states.some((state) => state.status === 'error' && RETRYABLE.has(state.error))) return;
      ctx.setTimeout(() => {
        if (slots.get(slot.article) !== slot || !slot.article.isConnected) return;
        slot.requested = false;
        viewportObserver.observe(slot.article);
      }, RETRY_DELAY_MS);
    }

    function scheduleFlush() {
      if (queue.size && flushTimer === undefined && !flushing) flushTimer = ctx.setTimeout(flush, FLUSH_DELAY_MS);
    }

    /** Sends whole posts, never splitting one post's tokens across messages, up to ITEMS_PER_MESSAGE addresses; one send at a time. */
    async function flush() {
      flushTimer = undefined;
      flushing = true;
      try {
        const batch: Slot[] = [];
        let size = 0;
        for (const slot of queue) {
          if (batch.length && size + slot.items.length > ITEMS_PER_MESSAGE) break;
          batch.push(slot);
          size += slot.items.length;
        }
        for (const slot of batch) queue.delete(slot);
        const items = batch.flatMap((slot) => slot.items);
        if (!items.length) return;
        const results = await sendMessage('tokenChecks', items).catch(() => null);
        if (!ctx.isValid) return;
        for (const slot of batch) {
          slot.attempts++;
          const found = slot.items.map((item) => results?.find((r) => r.postId === item.postId && r.mint === item.mint));
          /** A card already shown keeps its logo while its post is asked about again, so it does not fall back to a letter. */
          const shownLogos = slot.states.map((state) => (state.status === 'ready' ? state.check.token.image : null));
          slot.states = slot.items.map(({ mint }, i) => {
            const check = found[i]?.check;
            if (check) return { status: 'ready', mint, check: withLogo(check, shownLogos[i] ?? null) };
            return { status: 'error', mint, error: found[i]?.error ?? 'upstream-unavailable' };
          });
          if (slot.host.isConnected) paint(slot);
          found.forEach((result, i) => result?.check && !shownLogos[i] && loadLogo(slot, i, tokenLogo(result.check)));
          retryLater(slot);
        }
      } finally {
        flushing = false;
        scheduleFlush();
      }
    }

    /** Queues a post's checks once it comes within PRELOAD_MARGIN of the screen. */
    const viewportObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const slot = slots.get(entry.target as HTMLElement);
          viewportObserver.unobserve(entry.target);
          if (!slot || slot.requested) continue;
          slot.requested = true;
          queue.add(slot);
        }
        scheduleFlush();
      },
      { rootMargin: PRELOAD_MARGIN },
    );

    function scanPosts() {
      for (const slot of [...slots.values()]) if (!slot.article.isConnected) dropSlot(slot);
      for (const article of document.querySelectorAll<HTMLElement>(ARTICLE)) {
        const existing = slots.get(article);
        const post = readPost(article);
        /** The tokens are compared too: the same post can show more of them later, such as when X expands its text in place. */
        const unchanged = existing && post && existing.postId === post.postId && existing.items.map((item) => item.mint).join() === post.mints.join();
        if (unchanged && existing.host.isConnected) continue;
        if (existing) dropSlot(existing);
        if (!post) continue;
        const items: TokenCheckRequestItem[] = post.mints.map((mint) => ({ postId: post.postId, handle: post.handle, mint }));
        const anchor = items.length ? checkAnchor(article) : null;
        if (!anchor) continue;
        const { host, root } = createHost();
        anchor.parent.insertBefore(host, anchor.before);
        const slot: Slot = { article, postId: post.postId, host, root, items, states: items.map((item) => ({ status: 'loading', mint: item.mint })), requested: false, attempts: 0 };
        slots.set(article, slot);
        paint(slot);
        viewportObserver.observe(article);
      }
    }

    function removeAll() {
      for (const slot of [...slots.values()]) dropSlot(slot);
    }

    let scanTimer: number | undefined;
    function scheduleScan() {
      if (scanTimer !== undefined) return;
      scanTimer = ctx.setTimeout(() => {
        scanTimer = undefined;
        if (settings.checksOnPosts) scanPosts();
      }, SCAN_THROTTLE_MS);
    }

    const pageObserver = new MutationObserver(scheduleScan);
    pageObserver.observe(document.body, { childList: true, subtree: true });
    /** X switches its display theme by restyling the page; cards follow without a reload. */
    const themeObserver = new MutationObserver(() => {
      const next = readXTheme();
      if (next === theme) return;
      theme = next;
      paintAll();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] });
    ctx.setInterval(() => void refreshMoney().then(paintAll), MONEY_REFRESH_MS);
    ctx.onInvalidated(() => {
      pageObserver.disconnect();
      themeObserver.disconnect();
      viewportObserver.disconnect();
      removeAll();
    });
    ctx.addEventListener(window, 'wxt:locationchange', scheduleScan);

    const unwatchSettings = watchSettings(async (next) => {
      settings = next;
      await refreshMoney();
      if (!settings.checksOnPosts) removeAll();
      paintAll();
      scheduleScan();
    });
    /** After an extension reload the listeners died with the old context, and touching storage would throw. */
    ctx.onInvalidated(() => {
      if (browser.runtime?.id == null) return;
      unwatchSettings();
    });

    /** X's own changes can start scans while the rate loads, so cards drawn before it are drawn again in the chosen currency. */
    await refreshMoney();
    paintAll();
    scheduleScan();
  },
});
