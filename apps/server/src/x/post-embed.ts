import { BASE58_CLASS, isSolanaAddress } from '@xglance/shared/solana';
import { isXHandle } from '@xglance/shared/x-post';

const OEMBED_URL = 'https://publish.x.com/oembed';
const TIMEOUT_MS = 8000;
/** The longest post text kept; X's own limit for long posts is 25,000 characters. */
const MAX_TEXT_LENGTH = 25_000;
/** Short links of one post that are expanded; a post rarely has more than a few. Other links, such as hashtags and mentions,
are kept as they are and do not count. */
const MAX_SHORT_LINKS = 10;
/** X's link shortener, which answers each short link with a redirect to the full address. */
const SHORT_LINK = /^https:\/\/t\.co\/[A-Za-z0-9]+$/;

/** One post as X's public embed service shows it. */
export interface EmbeddedPost {
  /** The author's handle and display name. */
  handle: string;
  name: string;
  /** The post's text, with links as X shortens them. */
  text: string;
  /** The full address of each link in the post, media links left out. */
  links: string[];
}

/** X's embed service or link shortener did not answer, or answered with something other than a post or a 404. */
export class EmbedUnavailableError extends Error {
  constructor(reason: string) {
    super(`X embed service: ${reason}`);
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decodeEntities = (html: string) =>
  html.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] !== '#') return Object.hasOwn(ENTITIES, code.toLowerCase()) ? ENTITIES[code.toLowerCase()]! : entity;
    const point = code[1] === 'x' || code[1] === 'X' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point <= 0x10ffff && (point < 0xd800 || point > 0xdfff) ? String.fromCodePoint(point) : entity;
  });

/** The post's text from the paragraph of the embed's HTML: line breaks kept, tags dropped, HTML entities decoded. The result is
plain text, which the clients render as text, never as HTML. */
const embedText = (paragraph: string) =>
  decodeEntities(paragraph.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')).slice(0, MAX_TEXT_LENGTH);

/** The links in the paragraph; a photo or video shows as `pic.twitter.com/…` and is left out. */
const embedLinks = (paragraph: string) =>
  [...paragraph.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)]
    .filter((link) => !link[2]!.startsWith('pic.twitter.com'))
    .map((link) => decodeEntities(link[1]!));

/** The full address of an X short link, read from its redirect without following it. A short link X answers without a redirect,
as for a removed link, stays as it is, since it can name nothing; no answer, a 429 or a server error fails, so the save can be
tried again. */
async function expandLink(href: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(href, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    throw new EmbedUnavailableError(`short link: ${e instanceof Error ? e.name : 'no answer'}`);
  }
  await res.body?.cancel();
  const location = res.headers.get('location');
  if (res.status === 429 || res.status >= 500) throw new EmbedUnavailableError(`short link answered ${res.status}`);
  return res.status >= 300 && res.status <= 399 && location ? location : href;
}

interface EmbedAnswer {
  url?: unknown;
  author_name?: unknown;
  author_url?: unknown;
  html?: unknown;
}

/** X's embed service's answer for a post; null when X has no such public post, as for one that was deleted or is protected. */
async function fetchEmbed(postId: string): Promise<EmbedAnswer | null> {
  const url = `${OEMBED_URL}?${new URLSearchParams({ url: `https://x.com/i/status/${postId}`, omit_script: 'true', dnt: 'true' })}`;
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    throw new EmbedUnavailableError(e instanceof Error ? e.name : 'no answer');
  }
  if (res.status === 404 || res.status === 403) {
    await res.body?.cancel();
    return null;
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw new EmbedUnavailableError(`status ${res.status}`);
  }
  const body = (await res.json().catch(() => null)) as EmbedAnswer | null;
  if (!body) throw new EmbedUnavailableError('unexpected answer');
  return body;
}

/** True while X's embed service shows the post. */
export const embedShows = async (postId: string) => (await fetchEmbed(postId)) !== null;

/** A post by its ID from X's public embed service, with its short links expanded; null when X has no such public post. */
export async function fetchEmbeddedPost(postId: string): Promise<EmbeddedPost | null> {
  const body = await fetchEmbed(postId);
  if (!body) return null;
  const handle = typeof body.author_url === 'string' ? /^https:\/\/(?:x|twitter)\.com\/([^/?#]+)$/.exec(body.author_url)?.[1] : undefined;
  const postUrl = typeof body.url === 'string' ? body.url : '';
  /** X writes the embed as `<blockquote><p>text</p>&mdash; name (@handle) <a>date</a></blockquote>`. */
  const paragraph = typeof body.html === 'string' ? /<p\b[^>]*>([\s\S]*?)<\/p>/.exec(body.html)?.[1] : undefined;
  if (!handle || !isXHandle(handle) || typeof body.author_name !== 'string' || paragraph === undefined || !postUrl.endsWith(`/status/${postId}`)) {
    throw new EmbedUnavailableError('unexpected answer');
  }
  let shortLinks = 0;
  const links = embedLinks(paragraph).map((href) => (SHORT_LINK.test(href) && shortLinks++ < MAX_SHORT_LINKS ? expandLink(href) : href));
  return { handle, name: body.author_name, text: embedText(paragraph), links: await Promise.all(links) };
}

/** True when the post names the address in its text, as X's `solana:` cashtags also show there, or in a link's full address,
such as a launchpad page. A piece of a longer base58 run does not count. */
export function postNames(post: EmbeddedPost, address: string): boolean {
  /** Only base58 reaches the pattern below, so it holds no regular-expression syntax. */
  if (!isSolanaAddress(address)) return false;
  const pattern = new RegExp(`(?<!${BASE58_CLASS})${address}(?!${BASE58_CLASS})`);
  const decoded = post.links.map((link) => {
    try {
      return decodeURIComponent(link);
    } catch {
      return link;
    }
  });
  return [post.text, ...decoded].some((text) => pattern.test(text));
}
