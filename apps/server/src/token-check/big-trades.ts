import { BIG_TRADE_USD, type BigTrades, type BigTradeTotals } from '@xglance/shared/api';

import type { CoinGecko } from '../coingecko/client.ts';
import { largeTokenTrades } from '../coingecko/onchain.ts';
import { parseNumber } from '../coingecko/parse.ts';
import { HOUR_S } from '../time.ts';

/** CoinGecko refuses a trade window that ends after its own clock, so a window still running ends this many seconds before now. */
const CLOCK_MARGIN_S = 5;

function totals(values: number[]): BigTradeTotals {
  return { count: values.length, usd: values.reduce((sum, usd) => sum + usd, 0), largestUsd: values.length ? Math.max(...values) : null };
}

/** Big buys and sells of a token in the hour after a post. CoinGecko lists a row for each pool a transaction traded in, so rows
are joined by transaction: a route split across pools counts once, and a transaction on both sides, an arbitrage, not at all. */
export async function bigTradesAfter(cg: CoinGecko, postedAt: number, mint: string, now: number): Promise<BigTrades> {
  const hourEnd = postedAt + HOUR_S;
  const to = Math.min(hourEnd, now - CLOCK_MARGIN_S);
  const res = to > postedAt ? await largeTokenTrades(cg, mint, postedAt, to, BIG_TRADE_USD) : null;
  const byTransaction = new Map<string, { kinds: Set<string>; usd: number }>();
  for (const { attributes } of res?.data ?? []) {
    const usd = parseNumber(attributes.volume_in_usd);
    if (usd === null) continue;
    const trade = byTransaction.get(attributes.tx_hash) ?? { kinds: new Set<string>(), usd: 0 };
    trade.kinds.add(attributes.kind);
    trade.usd += usd;
    byTransaction.set(attributes.tx_hash, trade);
  }
  const side = (kind: 'buy' | 'sell') => totals([...byTransaction.values()].filter((t) => t.kinds.size === 1 && t.kinds.has(kind)).map((t) => t.usd));
  return { to: to === hourEnd ? hourEnd : null, buys: side('buy'), sells: side('sell'), truncated: Boolean(res?.meta?.next_cursor) };
}
