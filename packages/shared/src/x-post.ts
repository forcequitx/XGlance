/** X snowflake epoch in milliseconds; bits 22 and up of a post ID hold its creation time since then. */
const X_EPOCH_MS = 1288834974657n;

/** An X post ID: a snowflake of 15 to 20 digits. */
export function isPostId(text: string): boolean {
  return /^\d{15,20}$/.test(text);
}

/** Creation time in unix seconds encoded in an X post ID, or null for an ID that is not a snowflake. An ID that decodes to a
time before March 2011 is not treated as one. */
export function postIdToUnixSeconds(postId: string): number | null {
  if (!isPostId(postId)) return null;
  const ms = (BigInt(postId) >> 22n) + X_EPOCH_MS;
  const seconds = Number(ms / 1000n);
  return seconds > 1_300_000_000 ? seconds : null;
}

/** X handles are 1 to 15 letters, digits or underscores. */
export function isXHandle(text: string): boolean {
  return /^[A-Za-z0-9_]{1,15}$/.test(text);
}
