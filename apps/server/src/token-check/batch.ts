import type { TokenCheckRequestItem, TokenCheckResult } from '@xglance/shared/api';

import { UpstreamError, type CoinGecko } from '../coingecko/client.ts';
import { OverLimitError } from '../limits.ts';
import { nowSeconds } from '../time.ts';
import { buildTokenCheck } from './build.ts';

/** Checks a batch of tokens at the same time; a failed token fails only its own result. A used-up limit, the caller's or the
CoinGecko plan's, makes the token `upstream-busy`. `logFailure` records an unexpected error. */
export function checkTokens(cg: CoinGecko, items: TokenCheckRequestItem[], logFailure: (e: unknown) => void): Promise<TokenCheckResult[]> {
  const now = nowSeconds();
  return Promise.all(
    items.map(async (item): Promise<TokenCheckResult> => {
      const { postId, mint } = item;
      try {
        return { postId, mint, ...(await buildTokenCheck(cg, item, now)) };
      } catch (e) {
        if (e instanceof OverLimitError) return { postId, mint, error: 'upstream-busy' };
        if (e instanceof UpstreamError) return { postId, mint, error: e.code };
        logFailure(e);
        return { postId, mint, error: 'upstream-unavailable' };
      }
    }),
  );
}
