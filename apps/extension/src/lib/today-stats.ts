import { hasBadLiquidity } from './liquidity';
import type { SeenCheck } from './storage';
import { isCopy } from './verdict';

export interface TodayStats {
  total: number;
  copies: number;
  /** Checks with fake or nearly empty liquidity; one can also be a copy. */
  badLiquidity: number;
}

function startOfToday(): number {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  return midnight.getTime() / 1000;
}

/** Counts of the token checks first seen since midnight, local time. */
export function todayStats(history: SeenCheck[]): TodayStats {
  const start = startOfToday();
  const checks = history.filter((entry) => entry.seenAt >= start).map((entry) => entry.check);
  return {
    total: checks.length,
    copies: checks.filter(isCopy).length,
    badLiquidity: checks.filter(hasBadLiquidity).length,
  };
}
