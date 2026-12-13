import type { HolderHistory, HolderPoint, HolderRange, TokenCheck, TopHolder } from '@xglance/shared/api';
import { formatCount, formatSignedCount } from '@xglance/shared/format';

import type { IconName } from '@/components/Icon';

import { toneOf, type Tone } from './tone';

export const RANGE_LABELS: Record<HolderRange, string> = { '24h': '24 hours', '7d': '7 days', '30d': '30 days', all: 'All time' };

/** A liquidity pool among the holders, which CoinGecko labels `LP`; it is not a person's wallet. */
export const isPool = (holder: TopHolder) => holder.label === 'LP';

/** Supply held by liquidity pools among the 10 largest holders; null when the holder list did not load. */
export function poolSupplyPct(check: TokenCheck): number | null {
  return check.topHolders ? check.topHolders.filter(isPool).reduce((sum, h) => sum + h.pct, 0) : null;
}

/** Supply held by the 10 largest holders that are not pools; null without the holder list, because the raw top 10 counts the
pool as a wallet. */
export function top10WalletsPct(check: TokenCheck): number | null {
  const pool = poolSupplyPct(check);
  const top10 = check.token.spread?.top10;
  return pool === null || top10 == null ? null : Math.max(0, top10 - pool);
}

interface HolderChange {
  /** "+4,665", "−5,761" or "No change". */
  text: string;
  /** "+165.7%", "<0.01%" or empty when nothing changed. */
  pct: string;
  tone: Tone;
  /** Percent change, for sizing visuals. */
  value: number;
}

/** The change between a timeframe's first snapshot and the latest count, in words and as a percent. */
export function holderChange([from, to]: [HolderPoint, HolderPoint]): HolderChange {
  const delta = to[1] - from[1];
  const pct = from[1] ? (delta / from[1]) * 100 : 0;
  const a = Math.abs(pct);
  return {
    text: delta === 0 ? 'No change' : formatSignedCount(delta),
    /** From zero holders there is no percent to give, only the count. */
    pct: delta === 0 || !from[1] ? '' : a < 0.01 ? '<0.01%' : `${pct > 0 ? '+' : '−'}${a.toFixed(a < 1 ? 2 : 1)}%`,
    tone: toneOf(delta),
    value: pct,
  };
}

/** A length of history in hours below two days, else in days: 42h, 5d. */
function historyLength(seconds: number): string {
  const hours = seconds / 3600;
  return hours < 48 ? `${Math.round(hours)}h` : `${Math.round(hours / 24)}d`;
}

/** The series cut into `count` equal time slices, each holding the last count seen by its end. */
export function timeSlices(series: HolderPoint[], count: number): HolderPoint[] {
  const t0 = series[0]![0];
  const t1 = series.at(-1)![0];
  const slices: HolderPoint[] = [];
  for (let i = 1; i <= count; i++) {
    const end = t0 + ((t1 - t0) * i) / count;
    /** One second of slack keeps the last snapshot in the last slice despite rounding. */
    const last = series.findLast((p) => p[0] <= end + 1) ?? series[0]!;
    slices.push([end, last[1]]);
  }
  return slices;
}

/** Why a timeframe has no change: the token's whole history is shorter, or CoinGecko has no snapshot that far back. */
export function missingHistoryReason(history: HolderHistory, range: HolderRange): string {
  const series = history.series[range];
  const partial = range === '30d' || range === 'all' || history.startsWithinWeek;
  return series && series.length > 1 && partial ? `Only ${historyLength(series.at(-1)![0] - series[0]![0])} of history so far, shown in full` : 'Not enough history for this timeframe';
}

export type SupplyPartKind = 'pool' | 'wallets' | 'ranks11to20' | 'ranks21to40' | 'rest';

/** Supply split into the liquidity pool, the other top 10 wallets and the rank groups; without the holder list the pool cannot
be told apart, so the top 10 stays whole and is labelled as holders, not wallets. */
export function supplyParts(check: TokenCheck): Array<{ kind: SupplyPartKind; label: string; pct: number }> {
  const spread = check.token.spread;
  if (!spread) return [];
  const pool = poolSupplyPct(check);
  const wallets = top10WalletsPct(check);
  return [
    ...(pool === null || wallets === null ? [{ kind: 'wallets' as const, label: 'Top 10 holders', pct: spread.top10 }] : [{ kind: 'pool' as const, label: 'Liquidity pool', pct: pool }, { kind: 'wallets' as const, label: 'Top 10 wallets', pct: wallets }]),
    { kind: 'ranks11to20', label: 'Ranks 11–20', pct: spread.ranks11to20 },
    { kind: 'ranks21to40', label: 'Ranks 21–40', pct: spread.ranks21to40 },
    { kind: 'rest', label: 'Everyone else', pct: spread.rest },
  ];
}

/** How concentrated the supply is, counting the pool apart from wallets; null without the holder list. */
export function supplyConcentration(check: TokenCheck): { label: string; tone: Tone; icon: IconName } | null {
  const pool = poolSupplyPct(check);
  const wallets = top10WalletsPct(check);
  if (pool === null || wallets === null) return null;
  if (pool >= 50) return { label: 'Pool holds most of the supply', tone: 'warn', icon: 'alert' };
  if (wallets >= 50) return { label: 'Concentrated', tone: 'down', icon: 'alert' };
  if (wallets >= 20) return { label: 'Worth watching', tone: 'warn', icon: 'alert' };
  return { label: 'Spread out', tone: 'up', icon: 'users' };
}

/** Font size that keeps a holder count within 84px, inside the donut's 96px hole: about 0.6em per digit and 0.3em per comma,
at most 24px. */
export function holderCountFontSize(n: number): number {
  const text = formatCount(n);
  const commas = text.split(',').length - 1;
  return Math.min(24, Math.floor(84 / ((text.length - commas) * 0.6 + commas * 0.3)));
}
