import { BASE58_CLASS, isTokenMint } from '@xglance/shared/solana';

import { ACTION_BAR, POST_TEXT, QUOTED, SMART_TAG_LINK, STATUS_LINK } from './selectors';

/** One post: its ID, its author and the token addresses it names. A $TICKER alone names no token, so it is never looked up. */
interface Post {
  postId: string;
  handle: string;
  mints: string[];
}

/** A base58 run as long as an address; the lookahead here and the lookbehind in ADDRESS_IN_TEXT refuse a piece cut out of a
longer run. */
const ADDRESS = `${BASE58_CLASS}{32,44}(?!${BASE58_CLASS})`;
const ADDRESS_IN_TEXT = new RegExp(`(?<!${BASE58_CLASS})(${ADDRESS})`, 'g');
const ADDRESS_IN_TAG = new RegExp(`\\bsolana:(${ADDRESS})`, 'g');
/** A post path; group 3 is set for sub-pages such as `/photo/1`, so a bare timestamp link can be preferred. */
const STATUS_PATH = /^\/([A-Za-z0-9_]{1,15})\/status\/(\d{15,20})([/?].*)?$/;
const PROFILE_PATH = /^\/([A-Za-z0-9_]{1,15})$/;
/** Token checks shown under one post; further addresses are ignored. */
const MAX_TOKENS_PER_POST = 2;

/** True when `el` belongs to a post nested in `article` (a quote), whose tokens belong to another author. */
function inQuote(el: Element, article: Element): boolean {
  if (el.closest('article') !== article) return true;
  const quote = el.closest(QUOTED);
  return quote !== null && quote !== article && article.contains(quote);
}

const hrefOf = (link: HTMLAnchorElement) => link.getAttribute('href') ?? '';

/** Links of the post itself that match `selector`, never a quoted post's. */
const ownLinks = (article: HTMLElement, selector: string) => [...article.querySelectorAll<HTMLAnchorElement>(selector)].filter((link) => !inQuote(link, article));

/** The post's ID and author: its timestamp link, else a link to its media. The main post of a post page has
neither when it has no media, so its ID comes from the page address once its author matches. */
function postIdentity(article: HTMLElement): { postId: string; handle: string } | null {
  const paths = ownLinks(article, STATUS_LINK)
    .map((link) => hrefOf(link).match(STATUS_PATH))
    .filter((match) => match !== null);
  const own = paths.find((match) => !match[3]) ?? paths[0];
  if (own) return { handle: own[1]!, postId: own[2]! };
  const page = location.pathname.match(STATUS_PATH);
  const author = ownLinks(article, 'a[href^="/"]')
    .map((link) => hrefOf(link).match(PROFILE_PATH)?.[1])
    .find(Boolean);
  return page && author?.toLowerCase() === page[1]!.toLowerCase() ? { handle: page[1]!, postId: page[2]! } : null;
}

/** Distinct token addresses that `pattern` finds in the texts, in order. */
const mintsIn = (texts: string[], pattern: RegExp) => [...new Set(texts.flatMap((text) => [...text.matchAll(pattern)].map((match) => match[1]!)).filter(isTokenMint))];

/** The search query of each token X tagged in the post; a tag's address is only there, not in the visible text. */
const tagQueries = (article: HTMLElement) => ownLinks(article, SMART_TAG_LINK).map((link) => new URLSearchParams(hrefOf(link).split('?')[1]).get('q') ?? '');

/** The post's own text blocks in page order, never a quoted post's. X styles labels such as "Automated by @handle"
like post text and places them first, so the post body is one block among several, not the first one. */
function ownTexts(article: HTMLElement): HTMLElement[] {
  const blocks = [...article.querySelectorAll<HTMLElement>(POST_TEXT)].filter((block) => !inQuote(block, article));
  return blocks.filter((block) => !blocks.some((other) => other !== block && other.contains(block)));
}

/** Reads one post: its ID and author, and the tokens in its own text, never in a quoted post. When X tagged tokens in it,
only those count, because other addresses in such a post are usually wallets. */
export function readPost(article: HTMLElement): Post | null {
  if (article.parentElement?.closest('article')) return null;
  const identity = postIdentity(article);
  if (!identity) return null;
  const tagged = mintsIn(tagQueries(article), ADDRESS_IN_TAG);
  const mints = tagged.length ? tagged : mintsIn(ownTexts(article).map((block) => block.textContent ?? ''), ADDRESS_IN_TEXT);
  return { ...identity, mints: mints.slice(0, MAX_TOKENS_PER_POST) };
}

/** Where a token check goes: just above the post's own action bar (reply, repost, like), or after its body text. */
export function checkAnchor(article: HTMLElement): { parent: Element; before: Element | null } | null {
  const bar = [...article.querySelectorAll(ACTION_BAR)].findLast((group) => !inQuote(group, article));
  if (bar?.parentElement) return { parent: bar.parentElement, before: bar };
  const text = ownTexts(article).at(-1);
  return text?.parentElement ? { parent: text.parentElement, before: text.nextElementSibling } : null;
}
