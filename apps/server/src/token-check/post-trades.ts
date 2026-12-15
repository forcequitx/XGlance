import type { PostTrades, WalletHolding, WalletTrade, WalletTradeHistory, WalletTransfer } from '@xglance/shared/api';

import type { CoinGecko } from '../coingecko/client.ts';
import { tokenData, walletBalances, walletTrades, walletTransfers, type WalletPage, type WalletTradeAttributes, type WalletTransferAttributes } from '../coingecko/onchain.ts';
import { parseNumber } from '../coingecko/parse.ts';
import { OverLimitError } from '../limits.ts';
import { DAY_S, MINUTE_S, nowSeconds, parseUnixSeconds } from '../time.ts';

/** The period checked on each side of the post: a minute under the 30 days CoinGecko allows per request, so the window stays
inside the limit however CoinGecko counts its end minute. */
const WINDOW_S = 30 * DAY_S - MINUTE_S;
/** Pages of 300 read per window: 1,500 trades or transfers, more than all but trading bots make in 30 days. Each costs a call. */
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
  return at !== null && amount !== null && amount > 0 ? { at, side, amount, usd: parseNumber(attributes.volume_in_usd), signedByOther: false } : null;
}

/** A transfer that is no part of the wallet's own trades: a swap another wallet signed for it when the other side is one of the
token's pools, else a transfer from or to another address. CoinGecko prices neither. Null for one without a time or an amount. */
function toOtherMove(attributes: WalletTransferAttributes, pools: Set<string>): { trade: WalletTrade } | { transfer: WalletTransfer } | null {
  const incoming = attributes.direction === 'in';
  const at = parseUnixSeconds(attributes.block_timestamp);
  const amount = parseNumber(attributes.amount);
  if (at === null || amount === null || amount <= 0) return null;
  if (pools.has(incoming ? attributes.from_address : attributes.to_address)) return { trade: { at, side: incoming ? 'buy' : 'sell', amount, usd: null, signedByOther: true } };
  return { transfer: { at, direction: attributes.direction, amount } };
}

/** Reads one window page by page, at most MAX_PAGES_PER_WINDOW, handing each row to `take`. `failed` when CoinGecko answers 404
for a page, and other failures are thrown; `truncated` when pages remain unread. */
async function readWindow<A>(load: (cursor: string | null) => Promise<WalletPage<A> | null>, take: (id: string, attributes: A) => void): Promise<'complete' | 'truncated' | 'failed'> {
  let cursor: string | null = null;
  for (let pages = 0; pages < MAX_PAGES_PER_WINDOW; pages++) {
    const page: WalletPage<A> | null = await load(cursor);
    if (!page) return 'failed';
    for (const row of page.data) take(row.id, row.attributes);
    cursor = page.meta?.next_cursor ?? null;
    if (cursor === null) return 'complete';
  }
  return 'truncated';
}

/** Resolves a failed CoinGecko call to `failed` instead, so a lesser part of a wallet's answer never blanks the rest; a used-up
limit is still thrown. */
const settle = <T>(call: Promise<T>, failed: T): Promise<T> =>
  call.catch((e: unknown) => {
    if (e instanceof OverLimitError) throw e;
    return failed;
  });

/** The wallet's holding of the token now, from its holdings list; null when unknown. */
async function walletHolding(cg: CoinGecko, address: string, mint: string): Promise<WalletHolding | null> {
  const res = await walletBalances(cg, address);
  if (!res) return null;
  const { balances, total_holdings: total } = res.data.attributes;
  const row = balances.find((b) => b.address === mint);
  const amount = parseNumber(row?.balance);
  if (row) return amount === null ? null : { amount, usd: parseNumber(row.value_usd) };
  /** A token missing from a cut list may be among the holdings left out. */
  return balances.length >= total ? { amount: 0, usd: 0 } : null;
}

/** One wallet's trades and transfers of the token in each window, oldest first: its own trades, then each transfer that is no
part of one, matched by transaction. When a trade window has no answer, the trades are unknown. Transfers are returned only when
every trade was read, since an unread trade's transfer would read as a second swap; transfers or the holding that fail to load are
left out. */
async function walletHistory(cg: CoinGecko, address: string, mint: string, windows: Array<[number, number]>, pools: Promise<Set<string>>): Promise<WalletTradeHistory> {
  /** The windows share their boundary minute, so a row in it can arrive twice and is kept once by its ID. */
  const trades = new Map<string, WalletTrade>();
  const otherTransfers = new Map<string, WalletTransfer>();
  const ownTransactions = new Set<string>();
  const transfers = new Map<string, WalletTransferAttributes>();
  const [tradeReads, transferReads, holding] = await Promise.all([
    Promise.all(
      windows.map(([from, to]) =>
        readWindow(
          (cursor) => walletTrades(cg, address, mint, from, to, cursor),
          (id, attributes) => {
            ownTransactions.add(attributes.tx_hash);
            const trade = toWalletTrade(attributes, mint);
            if (trade) trades.set(id, trade);
          },
        ),
      ),
    ),
    settle(Promise.all(windows.map(([from, to]) => readWindow((cursor) => walletTransfers(cg, address, mint, from, to, cursor), (id, attributes) => transfers.set(id, attributes)))), ['failed' as const]),
    settle(walletHolding(cg, address, mint), null),
  ]);
  if (tradeReads.includes('failed')) return { address, trades: null, transfers: [], truncated: false, holding };
  const tradesComplete = tradeReads.every((read) => read === 'complete');
  if (tradesComplete) {
    const poolAddresses = await pools;
    for (const [id, attributes] of transfers) {
      const move = ownTransactions.has(attributes.tx_hash) ? null : toOtherMove(attributes, poolAddresses);
      if (move && 'trade' in move) trades.set(id, move.trade);
      else if (move) otherTransfers.set(id, move.transfer);
    }
  }
  const truncated = !tradesComplete || transferReads.some((read) => read !== 'complete');
  const oldestFirst = <T extends { at: number }>(rows: Map<string, T>) => [...rows.values()].sort((a, b) => a.at - b.at);
  return { address, trades: oldestFirst(trades), transfers: oldestFirst(otherTransfers), truncated, holding };
}

/** The addresses of the token's top pools, so a transfer from or to one reads as a swap; empty when the token's data does not load. */
async function tokenPools(cg: CoinGecko, mint: string): Promise<Set<string>> {
  const data = await settle(tokenData(cg, mint), null);
  return new Set((data?.included ?? []).filter((item) => item.type === 'pool').map((pool) => pool.attributes.address));
}

/** Movements of a token by each wallet from 30 days before the post until now, at most 30 days after it, and what each holds now.
A wallet whose trades fail to load gets null trades on its own; when every wallet's do, the failure is thrown. A used-up limit is
always thrown. */
export async function postTrades(cg: CoinGecko, postedAt: number, mint: string, wallets: string[]): Promise<PostTrades> {
  const { from, end, reachesNow, windows } = postWindows(postedAt, nowSeconds());
  const pools = tokenPools(cg, mint);
  /** Awaited only once a wallet's trades are read; a used-up limit surfaces there, and an early failure leaves it unawaited. */
  pools.catch(() => undefined);
  let failure: unknown = null;
  const histories = await Promise.all(
    wallets.map((address) =>
      walletHistory(cg, address, mint, windows, pools).catch((e: unknown): WalletTradeHistory => {
        if (e instanceof OverLimitError) throw e;
        failure = e;
        return { address, trades: null, transfers: [], truncated: false, holding: null };
      }),
    ),
  );
  if (failure && histories.every((h) => h.trades === null)) throw failure;
  return { from, to: reachesNow ? null : end, wallets: histories };
}
