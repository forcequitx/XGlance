import { BASE58_CLASS } from '@xglance/shared/solana';

const TIMEOUT_MS = 8000;

/** The post's own `cashtag_attachments` in the data x.com writes into the page, where quotes may be escaped as `\"`. X sorts a
post's fields by name, and the ones before this list hold no braces. Only digits reach `postId`. */
const attachmentsOf = (postId: string) =>
  new RegExp(String.raw`\\?"rest_id\\?":\\?"${postId}\\?",\\?"result\\?":\{[^{}]{0,200}?\\?"cashtag_attachments\\?":\[([^\]]*)\]`);
const ATTACHED_ADDRESS = new RegExp(`solana:(${BASE58_CLASS}{32,44})(?!${BASE58_CLASS})`, 'g');

/** The post's page on x.com; null, logged, when x.com does not answer with it. */
async function fetchPostPage(handle: string, postId: string): Promise<string | null> {
  try {
    /** Redirects are followed, as x.com sends a handle in other letter case to the post's own address; a page from any other
    origin is not read. The request carries no key. */
    const res = await fetch(`https://x.com/${handle}/status/${postId}`, { headers: { accept: 'text/html' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.ok && new URL(res.url).origin === 'https://x.com') return await res.text();
    await res.body?.cancel();
    console.error(`X post page ${postId}: status ${res.status}`);
  } catch (e) {
    console.error(`X post page ${postId}: ${e instanceof Error ? e.name : 'no answer'}`);
  }
  return null;
}

/** Token addresses of the price cards X shows under a post, each kept as a cashtag attachment `solana:<mint>`. X's embed service
and FxTwitter leave these out, so they are read from the post's page on x.com. Empty when the post has none, and also when the
page or its data cannot be read, so a token named only in a price card is then refused as not in the post. */
export async function postPriceCardMints(handle: string, postId: string): Promise<string[]> {
  const page = await fetchPostPage(handle, postId);
  if (page === null) return [];
  const attachments = attachmentsOf(postId).exec(page);
  if (!attachments) {
    console.error(`X post page ${postId}: no cashtag_attachments for the post`);
    return [];
  }
  return [...attachments[1]!.matchAll(ATTACHED_ADDRESS)].map((match) => match[1]!);
}
