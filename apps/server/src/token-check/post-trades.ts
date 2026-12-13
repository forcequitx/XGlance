import type { PostTrades, WalletTrade, WalletTradeHistory } from '@xglance/shared/api';

import type { CoinGecko } from '../coingecko/client.ts';
import { walletTrades, type WalletTradeAttributes } from '../coingecko/onchain.ts';
import { parseNumber } from '../coingecko/parse.ts';
import { OverLimitError } from '../limits.ts';
import { DAY_S, MINUTE_S, nowSeconds, parseUnixSeconds } from '../time.ts';

/** The period checked on each side of the post: a minute under the 30 days CoinGecko allows per request, so the window stays
inside the limit however CoinGecko counts its end minute. */
const WINDOW_S = 30 * DAY_S - MINUTE_S;
/** Pages of 300 trades read per window: 1,500 trades, more than all but trading bots make in 30 days. Each costs a call. */
const MAX_PAGES_PER_WINDOW = 5;

/** The two windows checked around a post: 30 days before it, then from the post to now or to 30 days after it, whichever is
sooner. They meet on the minute after the post. Every time is a whole minute no later than the current one, since CoinGecko
takes times to the minute and a window must not end in the future. */
function postWindows(postedAt: number, now: number): { from: number; end: number; reachesNow: boolean; windows: Array<[number, number]> } {
  const currentMinute = Math.floor(now / MINUTE_S) * MINUTE_S;
  const pivot = Math.min(Math.ceil(postedAt / MINUTE_S) * MINUTE_S, currentMinute);
  const end = Math.min(currentMinute, pivot + WINDOW_S);
  const before: [number, number] = [pivot - WINDOW_S, pivot];
  return { from: pivot - WINDOW_S, end, reachesNow: end === currentMinute, windows: end > pivot ? [before, [pivot, end]] : [before] };
}

/** A trade as the wallet saw it: a buy when the token came in, a sell when it went out. Rows that do not involve the token are
dropped. */
function toWalletTrade(attributes: WalletTradeAttributes, mint: string): WalletTrade | null {
  const side = attributes.to_token_address === mint ? 'buy' : attributes.from_token_address === mint ? 'sell' : null;
  if (!side) return null;
  const at = parseUnixSeconds(attributes.block_timestamp);
  const amount = parseNumber(side === 'buy' ? attributes.to_token_amount : attributes.from_token_amount);
  return at !== null && amount !== null && amount > 0 ? { at, side, amount, usd: parseNumber(attributes.volume_in_usd) } : null;
}

/** One wallet's trades of the token in each window, oldest first, each window read page by page up to MAX_PAGES_PER_WINDOW. A
window CoinGecko has no answer for leaves the trades unknown. */
async function walletHistory(cg: CoinGecko, address: string, mint: string, windows: Array<[number, number]>): Promise<WalletTradeHistory> {
  /** The windows share their boundary minute, so a trade in it can arrive twice and is kept once by its ID. */
  const byId = new Map<string, WalletTrade>();
  let truncated = false;
  const read = async ([from, to]: [number, number]): Promise<boolean> => {
    let cursor: string | null = null;
    for (let pages = 0; pages < MAX_PAGES_PER_WINDOW; pages++) {
      const page = await walletTrades(cg, address, mint, from, to, cursor);
      if (!page) return false;
      for (const row of page.data) {
        const trade = toWalletTrade(row.attributes, mint);
        if (trade) byId.set(row.id, trade);
      }
      cursor = page.meta?.next_cursor ?? null;
      if (cursor === null) return true;
    }
    truncated = true;
    return true;
  };
  const answered = await Promise.all(windows.map(read));
  if (!answered.every(Boolean)) return { address, trades: null, truncated: false };
  return { address, trades: [...byId.values()].sort((a, b) => a.at - b.at), truncated };
}

/** Trades of a token by each wallet from 30 days before the post until now, at most 30 days after it. A wallet whose lookup fails
gets null trades on its own; when every lookup fails, the failure is thrown. A used-up limit is always thrown. */
export async function postTrades(cg: CoinGecko, postedAt: number, mint: string, wallets: string[]): Promise<PostTrades> {
  const { from, end, reachesNow, windows } = postWindows(postedAt, nowSeconds());
  let failure: unknown = null;
  const histories = await Promise.all(
    wallets.map((address) =>
      walletHistory(cg, address, mint, windows).catch((e: unknown): WalletTradeHistory => {
        if (e instanceof OverLimitError) throw e;
        failure = e;
        return { address, trades: null, truncated: false };
      }),
    ),
  );
  if (failure && histories.every((h) => h.trades === null)) throw failure;
  return { from, to: reachesNow ? null : end, wallets: histories };
}
