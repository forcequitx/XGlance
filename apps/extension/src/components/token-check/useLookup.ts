import type { BigTrades, LinkedWallets, PostTrades, TokenActivity, TokenCheck, TokenCheckRequestItem } from '@xglance/shared/api';
import { useEffect, useState } from 'preact/hooks';

import { sendMessage } from '@/lib/messages';
import { checkKey } from '@/lib/storage';

/** The post and token a check is about, as the background's messages take them. */
export const checkItem = (check: TokenCheck): TokenCheckRequestItem => ({ postId: check.postId, handle: check.handle, mint: check.token.mint });

/** A value the background looks up: still loading, loaded, or failed when the background answered null or not at all. */
export type Lookup<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'failed' };

/** Runs `load` on mount and again when `key` changes; an answer for an earlier key is ignored. The returned `retry` loads the
same key again with `reload`, which may skip a cached answer; a retry counts only for the key it was made for. */
function useLookup<T>(key: string, load: () => Promise<T | null>, reload: () => Promise<T | null> = load): [Lookup<T>, () => void] {
  const [lookup, setLookup] = useState<Lookup<T>>({ status: 'loading' });
  const [retried, setRetried] = useState<{ key: string; count: number } | null>(null);
  const retries = retried?.key === key ? retried.count : 0;
  useEffect(() => {
    let live = true;
    setLookup({ status: 'loading' });
    void (retries ? reload() : load())
      .catch(() => null)
      .then((value) => {
        if (live) setLookup(value ? { status: 'ready', value } : { status: 'failed' });
      });
    return () => {
      live = false;
    };
  }, [key, retries]);
  return [lookup, () => setRetried((last) => ({ key, count: last?.key === key ? last.count + 1 : 1 }))];
}

/** Holder history and top traders for one token, and a retry that skips the extension's cached answer and asks the API again. */
export const useTokenActivity = (mint: string) => useLookup<TokenActivity>(mint, () => sendMessage('tokenActivity', mint), () => sendMessage('refreshTokenActivity', mint));

/** Wallets the post's author linked themselves; a failed lookup is never cached, so a retry asks again as it is. */
export const useLinkedWallets = (handle: string) => useLookup<LinkedWallets>(handle, () => sendMessage('linkedWallets', handle));

/** Trades of the check's token by the wallets the post's author linked themselves, and a retry that skips the extension's cached
answer, in which a wallet may not have loaded, and asks the API again. */
export const usePostTrades = (check: TokenCheck) =>
  useLookup<PostTrades>(checkKey(checkItem(check)), () => sendMessage('postTrades', checkItem(check)), () => sendMessage('refreshPostTrades', checkItem(check)));

/** Big trades of the check's token in the hour after the post; a failed load is never cached, so a retry asks again as it is. */
export const useBigTrades = (check: TokenCheck) => useLookup<BigTrades>(checkKey(checkItem(check)), () => sendMessage('bigTrades', checkItem(check)));
