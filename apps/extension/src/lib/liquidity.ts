import type { PoolFacts, TokenCheck } from '@xglance/shared/api';

/** Under this many dollars of SOL, USDC or USDT, liquidity counts as nearly empty. */
const NEARLY_EMPTY_USD = 5000;
/** Liquidity reads as fake when pools claim more than this many times the SOL, USDC and USDT they hold. */
const FAKE_LIQUIDITY_RATIO = 4;

/** The fake-liquidity rule, for one pool or for all of a token's pools together. */
export const isFakeLiquidity = (claimedUsd: number, referenceUsd: number) => claimedUsd > FAKE_LIQUIDITY_RATIO * referenceUsd;

/** unknown: no pool pairs with SOL, USDC or USDT. empty: the pools hold under NEARLY_EMPTY_USD of them. fake: the pools claim
far more than they hold. Empty is checked first. */
export function liquidityState(check: TokenCheck): 'fake' | 'empty' | 'ok' | 'unknown' {
  const liquidity = check.liquidity;
  if (!liquidity || liquidity.referenceUsd === null) return 'unknown';
  if (liquidity.referenceUsd < NEARLY_EMPTY_USD) return 'empty';
  return isFakeLiquidity(liquidity.claimedUsd, liquidity.referenceUsd) ? 'fake' : 'ok';
}

/** Liquidity that is fake or nearly empty. */
export const hasBadLiquidity = (check: TokenCheck) => ['fake', 'empty'].includes(liquidityState(check));

/** At or above this share of a pool's liquidity locked or burned, the lock reads as a good sign. */
export const MOSTLY_LOCKED_PCT = 90;

/** How a pool's liquidity is held. curve: the pool is a launchpad's bonding curve, which holds the liquidity until the token
graduates. moved: a finished curve, whose liquidity went to a new pool. share: the part CoinGecko reports locked or burned.
unknown: not reported, or the stored check has no lock fields. */
type PoolLock = { kind: 'curve'; graduationPct: number | null } | { kind: 'moved' } | { kind: 'share'; pct: number } | { kind: 'unknown' };

export function poolLock(pool: PoolFacts): PoolLock {
  if (pool.launchpad) return pool.launchpad.completed ? { kind: 'moved' } : { kind: 'curve', graduationPct: pool.launchpad.graduationPct };
  return pool.lockedPct == null ? { kind: 'unknown' } : { kind: 'share', pct: pool.lockedPct };
}

/** The pool the token check links to; null when the token has no pools. */
export const mainPool = (check: TokenCheck): PoolFacts | null => check.liquidity?.pools.find((pool) => pool.address === check.liquidity?.mainPool?.address) ?? null;

/** SOL, USDC and USDT in the pools against a balanced pool, 0 to 100: 100 when they make up at least half of the claimed
liquidity, as they do in a healthy pool. */
export function realLiquidityPct(check: TokenCheck): number | null {
  const liquidity = check.liquidity;
  if (!liquidity || liquidity.referenceUsd === null || liquidity.claimedUsd <= 0) return null;
  return Math.min(100, Math.round(((2 * liquidity.referenceUsd) / liquidity.claimedUsd) * 100));
}

/** A real-liquidity share in words, "under 1%" below 1, since it is rounded to whole percents. */
export const formatRealLiquidityPct = (pct: number) => (pct < 1 ? 'under 1%' : `${pct}%`);
