import type { LinkedWallets, PostTrades, TokenActivity, TokenCheckRequestItem } from '@xglance/shared/api';
import { useEffect, useState } from 'preact/hooks';

import { sendMessage } from '@/lib/messages';

/** A value the background looks up: still loading, loaded, or failed when the background answered null or not at all. */
export type Lookup<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'failed' };

/** Runs `load` on mount and again when `key` changes; an answer for an earlier key is ignored. */
function useLookup<T>(key: string, load: () => Promise<T | null>): Lookup<T> {
  const [lookup, setLookup] = useState<Lookup<T>>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    setLookup({ status: 'loading' });
    void load()
      .catch(() => null)
      .then((value) => {
        if (live) setLookup(value ? { status: 'ready', value } : { status: 'failed' });
      });
    return () => {
      live = false;
    };
  }, [key]);
  return lookup;
}

/** Holder history and top traders for one token. */
export const useTokenActivity = (mint: string) => useLookup<TokenActivity>(mint, () => sendMessage('tokenActivity', mint));

/** Wallets the post's author linked themselves. */
export const useLinkedWallets = (handle: string) => useLookup<LinkedWallets>(handle, () => sendMessage('linkedWallets', handle));

/** Trades of the post's token by the wallets its author linked themselves. */
export const usePostTrades = (item: TokenCheckRequestItem) => useLookup<PostTrades>(`${item.postId}:${item.mint}`, () => sendMessage('postTrades', item));
