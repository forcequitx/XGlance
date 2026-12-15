import { BASE58_CLASS, isTokenMint } from '@xglance/shared/solana';
import { HANDLE_PATTERN, POST_ID_PATTERN } from '@xglance/shared/x-post';

import { ACTION_BAR, POST_TEXT, QUOTED, SEARCH_LINK, STATUS_LINK, TOKEN_LOGO } from './selectors';

/** One post: its ID, its author and the token addresses it names. A $TICKER with no address behind it names no token, so it is
never looked up. */
interface Post {
  postId: string;
  handle: string;
  mints: string[];
}

/** A base58 run as long as an address; the lookahead here and the lookbehind in ADDRESS_IN_TEXT refuse a piece cut out of a
longer run. */
const ADDRESS = `${BASE58_CLASS}{32,44}(?!${BASE58_CLASS})`;
const ADDRESS_IN_TEXT = new RegExp(`(?<!${BASE58_CLASS})(${ADDRESS})`, 'g');
/** An address X marks as a Solana token: `solana:<mint>` in a search query, or `/solana/<mint>.png` in a token logo's path. */
const MARKED_ADDRESS = new RegExp(`\\bsolana[:/](${ADDRESS})`, 'g');
/** A post path; group 3 is set for sub-pages such as `/photo/1`, so a bare timestamp link can be preferred. */
const STATUS_PATH = new RegExp(`^/(${HANDLE_PATTERN})/status/(${POST_ID_PATTERN})([/?].*)?$`);
const PROFILE_PATH = new RegExp(`^/(${HANDLE_PATTERN})$`);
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

/** The query of each of the post's own search links, where X keeps the address of a tagged token or a price card. */
const searchQueries = (article: HTMLElement) => ownLinks(article, SEARCH_LINK).map((link) => new URLSearchParams(hrefOf(link).split('?')[1]).get('q') ?? '');

/** The path of each token logo in the post's own price cards, which holds the token's address. */
const logoPaths = (article: HTMLElement) =>
  [...article.querySelectorAll<HTMLImageElement>(TOKEN_LOGO)].filter((logo) => !inQuote(logo, article)).map((logo) => logo.getAttribute('src') ?? '');

/** The post's own text blocks in page order, never a quoted post's. X styles labels such as "Automated by @handle"
like post text and places them first, so the post body is one block among several, not the first one. */
function ownTexts(article: HTMLElement): HTMLElement[] {
  const blocks = [...article.querySelectorAll<HTMLElement>(POST_TEXT)].filter((block) => !inQuote(block, article));
  return blocks.filter((block) => !blocks.some((other) => other !== block && other.contains(block)));
}

/** Reads one post: its ID and author, and the tokens it names, never a quoted post's. Tokens X marks, by a smart tag or a price
card, are read from both its search links and its logo paths, so a change to one still leaves the other. Addresses in the text
count only when X marks none, because other addresses in a marked post are usually wallets. */
export function readPost(article: HTMLElement): Post | null {
  if (article.parentElement?.closest('article')) return null;
  const identity = postIdentity(article);
  if (!identity) return null;
  const marked = mintsIn([...searchQueries(article), ...logoPaths(article)], MARKED_ADDRESS);
  const mints = marked.length ? marked : mintsIn(ownTexts(article).map((block) => block.textContent ?? ''), ADDRESS_IN_TEXT);
  return { ...identity, mints: mints.slice(0, MAX_TOKENS_PER_POST) };
}

/** Where a token check goes: just above the post's own action bar (reply, repost, like), or after its body text. */
export function checkAnchor(article: HTMLElement): { parent: Element; before: Element | null } | null {
  const bar = [...article.querySelectorAll(ACTION_BAR)].findLast((group) => !inQuote(group, article));
  if (bar?.parentElement) return { parent: bar.parentElement, before: bar };
  const text = ownTexts(article).at(-1);
  return text?.parentElement ? { parent: text.parentElement, before: text.nextElementSibling } : null;
}
