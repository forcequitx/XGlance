import type { LiquidityFacts, PoolFacts } from '@xglance/shared/api';
import { formatDexName, formatMoney, formatShare, formatUtcTime, type Money } from '@xglance/shared/format';

import { Icon } from '@/components/Icon';
import { geckoTerminalPoolUrl } from '@/lib/config';
import { isFakeLiquidity, MOSTLY_LOCKED_PCT, poolLock } from '@/lib/liquidity';

import { Caption } from './Caption';
import { CopyAddress } from './CopyAddress';
import { EmptyState } from './EmptyState';

const looksFake = (pool: PoolFacts) => pool.referenceUsd !== null && isFakeLiquidity(pool.reserveUsd, pool.referenceUsd);

/** How the pool's liquidity is held, in a few words, and whether that reads as a good sign. */
function lockLine(pool: PoolFacts): [text: string, good: boolean] {
  const lock = poolLock(pool);
  switch (lock.kind) {
    case 'curve':
      return [`Held by the launchpad${lock.graduationPct !== null ? ` · ${formatShare(lock.graduationPct)} of the way to graduating` : ''}`, true];
    case 'moved':
      return ['Launch curve finished', false];
    case 'share':
      return [lock.pct === 0 ? 'Not locked' : `${formatShare(lock.pct)} locked`, lock.pct >= MOSTLY_LOCKED_PCT];
    case 'unknown':
      return ['Lock not reported', false];
  }
}

/** The token's top pools: what each claims, how much SOL, USDC or USDT is really in it and how its liquidity is held, each linked to
GeckoTerminal. */
export function PoolsPane({ liquidity, money }: { liquidity: LiquidityFacts | null; money: Money }) {
  if (!liquidity || !liquidity.pools.length) {
    return (
      <EmptyState icon="swap" title="No pools found">
        CoinGecko lists no trading pools for this token, so there is no liquidity to check.
      </EmptyState>
    );
  }
  return (
    <section class="xg-box xg-pools" aria-label="Pools">
      <Caption
        figures={[
          { label: 'Claimed', value: formatMoney(liquidity.claimedUsd, money) },
          liquidity.referenceUsd === null
            ? { label: 'Real', value: 'No SOL, USDC or USDT pair', tone: 't-warn' }
            : { label: 'Real', value: formatMoney(liquidity.referenceUsd, money), tone: isFakeLiquidity(liquidity.claimedUsd, liquidity.referenceUsd) ? 't-warn' : undefined },
        ]}
      />
        {liquidity.pools.map((pool) => {
          const [lock, good] = lockLine(pool);
          return (
            <div key={pool.address} class="xg-pool">
              <span>
                <a class="xg-pool-name" href={geckoTerminalPoolUrl(pool.address)} target="_blank" rel="noopener noreferrer" title={`Open ${pool.name} on GeckoTerminal`}>
                  {pool.name}
                  <Icon name="external" size={11} />
                </a>
                <small>
                  {formatDexName(pool.dex)}
                  {pool.createdAt !== null ? ` · opened ${formatUtcTime(pool.createdAt)} UTC` : ''}
                </small>
                <CopyAddress address={pool.address} label="pool address" />
              </span>
              <span class="end">
                <b>{formatMoney(pool.reserveUsd, money)}</b>
                <small class={looksFake(pool) ? 't-warn' : ''}>{pool.referenceUsd === null ? 'No SOL, USDC or USDT side' : `${formatMoney(pool.referenceUsd, money)} SOL, USDC or USDT`}</small>
                <small class={`xg-pool-lock ${good ? 't-up' : ''}`}>
                  <Icon name="lock" size={11} />
                  {lock}
                </small>
              </span>
            </div>
          );
        })}
    </section>
  );
}
