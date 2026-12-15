import type { LinkedWallets, PostTrades, PostTradesRequest, TokenCheckRequestItem } from '@xglance/shared/api';
import { isXHandle } from '@xglance/shared/x-post';

import { request } from './api';
import { authorWallets } from './author';
import { cached } from './session-cache';

/** A complete answer is reused for 10 minutes; a partial one is asked again after a minute. */
const COMPLETE_TTL_S = 600;
const PARTIAL_TTL_S = 60;
/** Trades of a period that runs to now, or with a wallet that did not load, are asked again after a minute. Trades of an ended
period do not change, but each wallet's holding now does, so that answer is reused for 10 minutes. */
const OPEN_TRADES_TTL_S = 60;
const CLOSED_TRADES_TTL_S = 600;
const tradesTtl = (trades: PostTrades) => (trades.to === null || trades.wallets.some((w) => w.trades === null) ? OPEN_TRADES_TTL_S : CLOSED_TRADES_TTL_S);

/** Wallets an X account's owner linked themselves, looked up through the XGlance API; null when the handle is invalid or the
lookup fails. */
export function getLinkedWallets(handle: string): Promise<LinkedWallets | null> {
  if (!isXHandle(handle)) return Promise.resolve(null);
  return cached(`wallets:${handle.toLowerCase()}`, (found: LinkedWallets) => (found.complete ? COMPLETE_TTL_S : PARTIAL_TTL_S), () => request<LinkedWallets>(`/v1/wallets/${encodeURIComponent(handle)}`, {}, 'wallets')).catch(() => null);
}

/** Trades of the post's token by the wallets its author linked themselves. The wallets come from the author's own lookup here, never
from the caller, so trades are only ever shown under the account that linked them. Null when the author has no such wallet or a
lookup fails. `fresh` asks the API again instead of using the cached answer. */
export async function getPostTrades({ postId, handle, mint }: TokenCheckRequestItem, fresh = false): Promise<PostTrades | null> {
  const linked = await getLinkedWallets(handle);
  const wallets = linked ? authorWallets(linked).map((w) => w.address) : [];
  if (!wallets.length) return null;
  return cached(
    `post-trades:${postId}:${mint}:${wallets.join(',')}`,
    tradesTtl,
    () => request<PostTrades>('/v1/post-trades', { method: 'POST', body: JSON.stringify({ postId, mint, wallets } satisfies PostTradesRequest) }),
    fresh,
  ).catch(() => null);
}
