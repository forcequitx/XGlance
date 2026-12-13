import type { PostPresence } from '@xglance/shared/api';

import { embedShows } from './post-embed.ts';

/** FxTwitter's public API (api.fxtwitter.com, by FxEmbed): free, no key, 1,000 requests a minute per address. */
const FXTWITTER_STATUS_URL = 'https://api.fxtwitter.com/2/status/';
const TIMEOUT_MS = 8000;

/** Whether X still shows a post, or null when that could not be told, as on a timeout or an error from either service. A post
is `not-on-x` only when FxTwitter answers 404 and X's own embed service agrees, so one service's outage never marks it gone. */
export async function postPresence(postId: string): Promise<Exclude<PostPresence, 'unknown'> | null> {
  let res: Response;
  try {
    res = await fetch(`${FXTWITTER_STATUS_URL}${postId}`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    return null;
  }
  /** FxTwitter mirrors X's answer in the body's `code`, which can differ from the HTTP status. */
  const body = (await res.json().catch(() => null)) as { code?: unknown; status?: { id?: unknown } | null } | null;
  const code = typeof body?.code === 'number' ? body.code : res.status;
  if (code === 200 && body?.status?.id === postId) return 'on-x';
  if (code === 401) return 'protected';
  if (code !== 404) return null;
  try {
    return (await embedShows(postId)) ? 'on-x' : 'not-on-x';
  } catch {
    return null;
  }
}
