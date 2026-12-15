import type { SavedPost, TokenCheckRequestItem } from '@xglance/shared/api';

import { request } from './api';
import { ApiError } from './api-error';
import { readSession, writeSession } from './session-cache';

/** A save confirmed on Solana does not change, so its answer is reused for 10 minutes. */
const SAVED_TTL_S = 600;

/** Why a save failed. busy: a save limit is used up, or saving is paused (429 or 503). gone: X shows no such post, or no token is
at the address (404). refused: the API refused the post (400): it does not name the token, or its author differs. failed: anything else. */
export type SaveFailure = 'busy' | 'gone' | 'refused' | 'failed';

const saveKey = ({ postId, mint }: Pick<TokenCheckRequestItem, 'postId' | 'mint'>) => `save:${postId}:${mint}`;

/** Only a confirmed save is cached: a pending one must be asked about again, and an unverified one may be fixed later. */
async function cacheIfSaved(saved: SavedPost): Promise<SavedPost> {
  if (saved.status === 'saved') await writeSession([{ key: saveKey(saved), value: saved, ttl: SAVED_TTL_S }]);
  return saved;
}

/** The post's saved token check as its attestation on Solana shows it now; null when it is not saved (404), `failed` when the
lookup failed, so a saved post is never offered to be saved again as if it were new. */
export async function getSavedPost(item: TokenCheckRequestItem): Promise<SavedPost | 'failed' | null> {
  const [hit] = await readSession<SavedPost>([saveKey(item)]);
  if (hit) return hit;
  return request<SavedPost>(`/v1/saves/${encodeURIComponent(item.postId)}/${encodeURIComponent(item.mint)}`, {}, 'save-lookups')
    .then(cacheIfSaved)
    .catch((e: unknown) => (e instanceof ApiError && e.status === 404 ? null : 'failed'));
}

/** Saves the post's token check on Solana; the answer is `pending` until Solana confirms it. */
export function savePost({ postId, handle, mint }: TokenCheckRequestItem): Promise<SavedPost | SaveFailure> {
  return request<SavedPost>('/v1/saves', { method: 'POST', body: JSON.stringify({ postId, handle, mint } satisfies TokenCheckRequestItem) }, 'saves')
    .then(cacheIfSaved)
    .catch((e: unknown): SaveFailure => {
      if (e instanceof ApiError && (e.status === 429 || e.status === 503)) return 'busy';
      if (e instanceof ApiError && e.status === 404) return 'gone';
      if (e instanceof ApiError && e.status === 400) return 'refused';
      return 'failed';
    });
}
