import type { HolderHistory, HolderPoint, TokenActivity, TopTrader } from '@xglance/shared/api';

import type { CoinGecko } from '../coingecko/client.ts';
import { holdersChart, tokenInfo, topTraders } from '../coingecko/onchain.ts';
import { parseNumber } from '../coingecko/parse.ts';
import { OverLimitError } from '../limits.ts';
import { DAY_S, parseUnixSeconds } from '../time.ts';
import { downsample } from './series.ts';

/** Points kept for the 7-day series; the chart holds a snapshot about every hour. */
const WEEK_POINTS = 70;
/** A snapshot stands for a timeframe's start only when it lies within this share of the timeframe from it. */
const START_TOLERANCE = 0.1;
/** A 7-day chart whose first snapshot is younger than this holds the token's whole history. */
const YOUNG_HISTORY_S = 6.5 * DAY_S;

/** The snapshot closest to `time`, or null when none lies within the tolerance, i.e. the history is too short. */
function snapshotNear(series: HolderPoint[], time: number, span: number): HolderPoint | null {
  let closest: HolderPoint | null = null;
  for (const point of series) if (!closest || Math.abs(point[0] - time) < Math.abs(closest[0] - time)) closest = point;
  return closest && Math.abs(closest[0] - time) <= span * START_TOLERANCE ? closest : null;
}

/** Resolves a failed CoinGecko call to null, so one part of the answer never blanks the rest, and records that it failed. */
type Settle = <T>(call: Promise<T>) => Promise<T | null>;

/** Holder history per timeframe. A token younger than the 7-day chart has no real day or week buckets
(they are labelled before the token existed), so its 30-day and all-time views use its own snapshots. */
async function holderHistory(cg: CoinGecko, mint: string, settle: Settle): Promise<HolderHistory | null> {
  const [info, week, month, all] = await Promise.all([settle(tokenInfo(cg, mint)), settle(holdersChart(cg, mint, '7')), settle(holdersChart(cg, mint, '30')), settle(holdersChart(cg, mint, 'max'))]);
  if (!week?.length) return null;
  const firstSnapshot = week[0]!;
  const lastSnapshot = week.at(-1)!;
  const holders = info?.data.attributes.holders;
  const updatedAt = parseUnixSeconds(holders?.last_updated);
  /** Token info's count, unless the chart's last snapshot is newer: the two are cached for different times. */
  const latest: HolderPoint = holders?.count && updatedAt !== null && updatedAt >= lastSnapshot[0] ? [updatedAt, holders.count] : lastSnapshot;
  const endingNow = (series: HolderPoint[]) => (series.length && series.at(-1)![0] < latest[0] ? [...series, latest] : series);
  const changeOver = (series: HolderPoint[] | null, span: number): [HolderPoint, HolderPoint] | null => {
    const from = series && snapshotNear(series, latest[0] - span, span);
    return from ? [from, latest] : null;
  };
  const young = firstSnapshot[0] > latest[0] - YOUNG_HISTORY_S;
  const weekSeries = endingNow(downsample(week, WEEK_POINTS));
  /** All time starts at the earliest snapshot of any chart; without the all-time chart the true start is unknown. */
  const starts = [firstSnapshot, month?.[0], all?.[0]].filter((point) => point !== undefined).sort((a, b) => a[0] - b[0]);
  const allStart = young ? firstSnapshot : all?.length ? starts[0]! : null;
  return {
    latest,
    series: {
      '24h': endingNow(week.filter(([time]) => time >= latest[0] - DAY_S)),
      '7d': weekSeries,
      '30d': young ? weekSeries : month?.length ? endingNow(month) : null,
      all: young ? weekSeries : all?.length ? endingNow(all) : null,
    },
    changes: { '24h': changeOver(week, DAY_S), '7d': changeOver(week, 7 * DAY_S), '30d': changeOver(month, 30 * DAY_S), all: allStart ? [allStart, latest] : null },
    startsWithinWeek: young,
  };
}

/** The top traders; `tracked` is false when CoinGecko answers that it keeps no list for the token, unlike a failed call, which
leaves the traders unknown. */
async function topTraderList(cg: CoinGecko, mint: string, settle: Settle): Promise<{ traders: TopTrader[] | null; tracked: boolean }> {
  const res = await settle(topTraders(cg, mint).then((answer) => ({ answer })));
  if (res && !res.answer) return { traders: null, tracked: false };
  const list = res?.answer?.data.attributes.traders;
  if (!list) return { traders: null, tracked: true };
  const traders = list.map((t) => ({
    address: t.address,
    realizedUsd: parseNumber(t.realized_pnl_usd),
    unrealizedUsd: parseNumber(t.unrealized_pnl_usd),
    buys: t.total_buy_count ?? 0,
    sells: t.total_sell_count ?? 0,
    bought: parseNumber(t.total_buy_token_amount) ?? 0,
    sold: parseNumber(t.total_sell_token_amount) ?? 0,
  }));
  return { traders, tracked: true };
}

/** Holder history and top traders for one token; each part is null on its own when its CoinGecko call fails, and `partial`
says one did. When a failure leaves neither part, it is thrown. A used-up limit is always thrown, so the caller is told to wait. */
export async function tokenActivity(cg: CoinGecko, mint: string): Promise<TokenActivity> {
  let failure: unknown = null;
  const settle: Settle = (call) =>
    call.catch((e: unknown) => {
      if (e instanceof OverLimitError) throw e;
      failure = e;
      return null;
    });
  const [history, { traders, tracked }] = await Promise.all([holderHistory(cg, mint, settle), topTraderList(cg, mint, settle)]);
  if (failure && !history && !traders) throw failure;
  return { holderHistory: history, traders, tradersTracked: tracked, partial: failure !== null };
}
