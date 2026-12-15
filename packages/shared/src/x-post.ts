/** X snowflake epoch in milliseconds; bits 22 and up of a post ID hold its creation time since then. */
const X_EPOCH_MS = 1288834974657n;

/** X handles are 1 to 15 letters, digits or underscores; post IDs are snowflakes of 15 to 20 digits. Regular-expression sources,
so the extension can match them inside an x.com path. */
export const HANDLE_PATTERN = '[A-Za-z0-9_]{1,15}';
export const POST_ID_PATTERN = '\\d{15,20}';

const POST_ID = new RegExp(`^${POST_ID_PATTERN}$`);
const HANDLE = new RegExp(`^${HANDLE_PATTERN}$`);

export function isPostId(text: string): boolean {
  return POST_ID.test(text);
}

/** Creation time in unix seconds encoded in an X post ID, or null for an ID that is not a snowflake. An ID that decodes to a
time before March 2011 is not treated as one. */
export function postIdToUnixSeconds(postId: string): number | null {
  if (!isPostId(postId)) return null;
  const ms = (BigInt(postId) >> 22n) + X_EPOCH_MS;
  const seconds = Number(ms / 1000n);
  return seconds > 1_300_000_000 ? seconds : null;
}

export function isXHandle(text: string): boolean {
  return HANDLE.test(text);
}

export const xPostUrl = (handle: string, postId: string) => `https://x.com/${encodeURIComponent(handle)}/status/${encodeURIComponent(postId)}`;
