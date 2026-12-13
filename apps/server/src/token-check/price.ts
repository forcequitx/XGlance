import type { PriceFacts } from '@xglance/shared/api';

import { UpstreamError, type CoinGecko } from '../coingecko/client.ts';
import { poolCandles, tokenTrades, type TokenTrade } from '../coingecko/onchain.ts';
import { DAY_S, HOUR_S, MINUTE_S, nowSeconds } from '../time.ts';
import { downsample } from './series.ts';

const SERIES_POINTS = 96;
const MAX_CANDLES = 1000;
/** Candle counts are requested in steps of this size, so checks of posts of a similar age ask for the same candles and share
one cached answer. */
const CANDLE_COUNT_STEP = 50;
/** CoinGecko refuses a trade window that ends after its own clock, so windows end this many seconds before now. */
const CLOCK_MARGIN_S = 5;
const TRADES_PER_WINDOW = 20;

/** Candle sizes from finest to coarsest; the finest one that covers the whole span in MAX_CANDLES candles is used. */
const CANDLE_SIZES: Array<{ timeframe: 'minute' | 'hour' | 'day'; aggregate: number; seconds: number }> = [
  { timeframe: 'minute', aggregate: 1, seconds: MINUTE_S },
  { timeframe: 'minute', aggregate: 5, seconds: 5 * MINUTE_S },
  { timeframe: 'minute', aggregate: 15, seconds: 15 * MINUTE_S },
  { timeframe: 'hour', aggregate: 1, seconds: HOUR_S },
  { timeframe: 'hour', aggregate: 4, seconds: 4 * HOUR_S },
  { timeframe: 'day', aggregate: 1, seconds: DAY_S },
];

/** USD price of the latest trade at or before `at`: looked for in the 10 minutes before, then in the day before. */
export async function priceAt(cg: CoinGecko, mint: string, at: number): Promise<number | null> {
  const to = Math.min(at, nowSeconds() - CLOCK_MARGIN_S);
  for (const lookback of [10 * MINUTE_S, DAY_S]) {
    let latest: TokenTrade | null = null;
    for (const trade of await tokenTrades(cg, mint, to - lookback, to, TRADES_PER_WINDOW)) {
      if (trade.at <= at && (!latest || trade.at > latest.at)) latest = trade;
    }
    if (latest) return latest.usd;
  }
  return null;
}

/** Price at the post (from `postPrice`, already started), now, the peak since, and a chart series from the post to now. */
export async function priceFacts(cg: CoinGecko, mint: string, postedAt: number, now: number, pool: string | null, nowUsd: number | null, postPrice: Promise<number | null>): Promise<PriceFacts> {
  const span = Math.max(now - postedAt, MINUTE_S);
  const size = CANDLE_SIZES.find((s) => span / s.seconds <= MAX_CANDLES) ?? CANDLE_SIZES.at(-1)!;
  const limit = Math.min(MAX_CANDLES, Math.ceil((span / size.seconds + 2) / CANDLE_COUNT_STEP) * CANDLE_COUNT_STEP);
  const [fromTrades, candles] = await Promise.all([postPrice.then((usd) => ({ usd }), (failure: unknown) => ({ failure })), pool ? poolCandles(cg, pool, mint, size.timeframe, size.aggregate, limit) : []]);
  /** When CoinGecko's trade search fails, as it can by running past the timeout for a busy token, the price at the post is the
  opening price of the main pool's candle that holds the post: a real price from at most one candle before it. Without that
  candle, or for a used-up limit or an error that is not a CoinGecko failure, the error stands, so no wrong price is shown. */
  let atPost: number | null;
  if ('usd' in fromTrades) atPost = fromTrades.usd;
  else {
    const holding = candles.find((candle) => candle.start <= postedAt && postedAt < candle.start + size.seconds);
    if (!(fromTrades.failure instanceof UpstreamError) || !holding) throw fromTrades.failure;
    atPost = holding.open;
  }
  /** The candle the post falls in is left out, because its high may be from before the post. */
  const sincePost = candles.filter((candle) => candle.start >= postedAt);

  /** The peak since the post is known only when the candles reach back to the post; a pool opened later, or a chart cut short,
  would hide it. */
  const reachesPost = candles.length > 0 && candles[0]!.start <= postedAt + size.seconds;
  let peak: number | null = null;
  let peakAt: number | null = null;
  if (reachesPost) {
    peak = atPost;
    peakAt = atPost === null ? null : postedAt;
    for (const { start, high } of sincePost) {
      if (peak === null || high > peak) {
        peak = high;
        peakAt = start;
      }
    }
    /** The live price can be newer than the last candle, so it can be the highest yet. */
    if (nowUsd !== null && (peak === null || nowUsd > peak)) {
      peak = nowUsd;
      peakAt = now;
    }
  }

  const series: PriceFacts['series'] = sincePost.map(({ start, close }) => [start, close]);
  if (atPost !== null) series.unshift([postedAt, atPost]);
  if (nowUsd !== null) series.push([now, nowUsd]);

  return { atPost, now: nowUsd, peak, peakAt, series: downsample(series, SERIES_POINTS) };
}
