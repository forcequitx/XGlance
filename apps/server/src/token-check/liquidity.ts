import { TRADE_WINDOWS, type LiquidityFacts, type PoolFacts } from '@xglance/shared/api';
import { REFERENCE_MINTS } from '@xglance/shared/solana';

import { mintFromId, type PoolList, type PoolResource, type TokenData } from '../coingecko/onchain.ts';
import { parseNumber } from '../coingecko/parse.ts';
import { parseUnixSeconds } from '../time.ts';

/** SOL, USDC or USDT held on the far side of a pool that pairs `mint` with one of them; null otherwise or when not
reported, so a missing figure is never read as an empty pool. */
function referenceSide(pool: PoolResource, mint: string): number | null {
  const base = mintFromId(pool.relationships?.base_token?.data?.id);
  const quote = mintFromId(pool.relationships?.quote_token?.data?.id);
  if (base === mint && quote && REFERENCE_MINTS[quote]) return parseNumber(pool.attributes.quote_token_liquidity_usd);
  if (quote === mint && base && REFERENCE_MINTS[base]) return parseNumber(pool.attributes.base_token_liquidity_usd);
  return null;
}

const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** The pool's trading in each window; a window missing any count is left out, so a partial answer never reads as zero. Null when
no window is complete. */
function poolTrades(transactions: PoolResource['attributes']['transactions']): PoolFacts['trades'] {
  const trades: NonNullable<PoolFacts['trades']> = {};
  for (const span of TRADE_WINDOWS) {
    const t = transactions?.[span];
    const [buys, sells, buyers, sellers] = [count(t?.buys), count(t?.sells), count(t?.buyers), count(t?.sellers)];
    if (buys !== null && sells !== null && buyers !== null && sellers !== null) trades[span] = { buys, sells, buyers, sellers };
  }
  return Object.keys(trades).length ? trades : null;
}

function poolFacts(pool: PoolResource, mint: string): PoolFacts {
  return {
    address: pool.attributes.address,
    name: pool.attributes.name,
    dex: pool.relationships?.dex?.data?.id ?? 'unknown',
    createdAt: parseUnixSeconds(pool.attributes.pool_created_at),
    reserveUsd: parseNumber(pool.attributes.reserve_in_usd) ?? 0,
    referenceUsd: referenceSide(pool, mint),
    trades: poolTrades(pool.attributes.transactions),
  };
}

/** Claimed vs real liquidity across a token's top pools. A pool's reported reserve counts the token side at
the token's own price, which a thin or wash-traded pool can inflate; the SOL/USDC/USDT side cannot. */
export function liquidityFacts(data: TokenData, mint: string): LiquidityFacts | null {
  const pools = (data.included ?? []).filter((item) => item.type === 'pool').map((pool) => poolFacts(pool, mint));
  if (!pools.length) return null;
  const reference = pools.filter((pool) => pool.referenceUsd !== null);
  /** The main pool holds the most SOL, USDC or USDT; without such a pool it is GeckoTerminal's first. */
  const main = reference.reduce<PoolFacts | null>((best, pool) => (best && best.referenceUsd! >= pool.referenceUsd! ? best : pool), null) ?? pools[0]!;
  return {
    claimedUsd: pools.reduce((sum, pool) => sum + pool.reserveUsd, 0),
    referenceUsd: reference.length ? reference.reduce((sum, pool) => sum + pool.referenceUsd!, 0) : null,
    pools,
    mainPool: { address: main.address },
  };
}

/** A percentage CoinGecko reports, kept within 0 to 100; null when missing. */
const percent = (value: string | number | null | undefined) => {
  const n = parseNumber(value);
  return n === null ? null : Math.min(100, Math.max(0, n));
};

/** The pool's buy and sell volume in each window; a window missing either side is left out, so a partial answer never reads as
zero. Null when no window is complete. */
function poolVolume(attributes: PoolResource['attributes'] | undefined): PoolFacts['volume'] {
  const volume: NonNullable<PoolFacts['volume']> = {};
  for (const span of TRADE_WINDOWS) {
    const [boughtUsd, soldUsd] = [parseNumber(attributes?.buy_volume_usd?.[span]), parseNumber(attributes?.sell_volume_usd?.[span])];
    if (boughtUsd !== null && soldUsd !== null) volume[span] = { boughtUsd, soldUsd };
  }
  return Object.keys(volume).length ? volume : null;
}

/** Adds each pool's locked liquidity, launch-curve state and buy and sell volume from CoinGecko's pool data. A pool missing from
`list`, or every pool when the call failed, gets null for each, read as not reported. */
export function withPoolDetails(liquidity: LiquidityFacts, list: PoolList | null): LiquidityFacts {
  const byAddress = new Map((list?.data ?? []).map((pool) => [pool.attributes.address, pool.attributes]));
  return {
    ...liquidity,
    pools: liquidity.pools.map((pool) => {
      const attributes = byAddress.get(pool.address);
      const launchpad = attributes?.launchpad_details;
      return {
        ...pool,
        lockedPct: percent(attributes?.locked_liquidity_percentage),
        launchpad: launchpad ? { graduationPct: percent(launchpad.graduation_percentage), completed: launchpad.completed === true } : null,
        volume: poolVolume(attributes),
      };
    }),
  };
}
