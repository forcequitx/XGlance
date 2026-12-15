import type { LiquidityFacts, PoolFacts } from '@xglance/shared/api';
import { formatDexName, formatDuration, formatMoney, formatShare, formatUtcTime, type Money } from '@xglance/shared/format';
import type { ComponentChildren } from 'preact';

import { Icon, type IconName } from '@/components/Icon';
import { geckoTerminalPoolUrl } from '@/lib/config';
import { isFakeLiquidity, MOSTLY_LOCKED_PCT, poolLock } from '@/lib/liquidity';

import { CopyAddress } from './CopyAddress';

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

/** When the token left its launch curve, against the post: "2 hours before the post". */
function curveEndText(endedAt: number, postedAt: number): string {
  return endedAt <= postedAt ? `${formatDuration(endedAt, postedAt)} before the post` : `${formatDuration(postedAt, endedAt)} after the post`;
}

/** The gauge's half circle: radius 57 around (70, 70) in a 140 by 76 box, from its left end (0) to its right end (1). */
const RADIUS = 57;
const arcPoint = (t: number) => [70 - RADIUS * Math.cos(Math.PI * t), 70 - RADIUS * Math.sin(Math.PI * t)];
const ARC = `M${arcPoint(0).join(' ')}A${RADIUS} ${RADIUS} 0 0 1 ${arcPoint(1).join(' ')}`;

/** Font size that keeps the reading within the dial's 74px opening: about 0.6em per character, at most 24px. */
const readingSize = (text: string) => Math.min(24, Math.floor(74 / (text.length * 0.6)));

/** A semicircle gauge filled to `pct` (0 to 100; none for null) in the tone's colour, the reading in its middle, and its label and
an optional line under it. With an `icon` instead of a reading, it is the empty dial of a state. */
function Gauge({ pct, tone, reading, icon, label, sub }: { pct: number | null; tone?: string; reading?: string; icon?: IconName; label?: string; sub?: ComponentChildren }) {
  return (
    <div class="xg-gauge">
      <div class="dial">
        <svg viewBox="0 0 140 76" aria-hidden="true">
          <path class="track" d={ARC} />
          {pct !== null && pct > 0 && <path class={`fill ${tone ?? ''}`} pathLength={100} d={ARC} style={{ strokeDasharray: `${Math.max(0.8, Math.min(100, pct)).toFixed(2)} 100` }} />}
        </svg>
        {icon ? (
          <span class="reading">
            <Icon name={icon} size={26} />
          </span>
        ) : (
          <b class={`reading ${tone ?? ''}`} style={{ fontSize: `${readingSize(reading ?? '—')}px` }}>
            {reading ?? '—'}
          </b>
        )}
      </div>
      {label && <span class="label">{label}</span>}
      {sub && <span class="sub">{sub}</span>}
    </div>
  );
}

/** A ruled row: its icon, its label at the start and its value at the end; the value moves under the label when both do not fit. */
function Row({ icon, iconTone, label, children, tone }: { icon?: IconName; iconTone?: string; label: string; children: ComponentChildren; tone?: string }) {
  return (
    <div class="xg-ruled">
      {icon && (
        <span class={`icon ${iconTone ?? ''}`}>
          <Icon name={icon} size={15} />
        </span>
      )}
      <span>{label}</span>
      <b class={tone ?? ''}>{children}</b>
    </div>
  );
}

/** The token's top pools: a gauge of the SOL, USDC and USDT really in them as a plain share of what they claim (the Overview's
share is against a balanced pool instead), beside the claim and, for a token that left a launchpad's bonding curve, when it left;
then one card per pool, its name linked to GeckoTerminal, with its value, DEX, opening time, real side, lock and address. */
export function PoolsPane({ liquidity, launchCurveEndedAt, postedAt, money }: { liquidity: LiquidityFacts | null; launchCurveEndedAt: number | null | undefined; postedAt: number; money: Money }) {
  if (!liquidity || !liquidity.pools.length) {
    return (
      <div class="xg-gauge-state" role="status">
        <Gauge pct={null} icon="swap" />
        <b>No pools found</b>
        <p>CoinGecko lists no trading pools for this token, so there is no liquidity to check.</p>
      </div>
    );
  }
  const real = liquidity.referenceUsd;
  const fake = real !== null && isFakeLiquidity(liquidity.claimedUsd, real);
  const rows = [
    <Row key="claimed" label="Claimed">
      {formatMoney(liquidity.claimedUsd, money)}
    </Row>,
    ...(launchCurveEndedAt != null
      ? [
          <Row key="curve" label="Left the launch curve">
            {curveEndText(launchCurveEndedAt, postedAt)}
          </Row>,
        ]
      : []),
  ];
  return (
    <section class="xg-pools" aria-label="Pools">
      <div class="xg-gauge-lead">
        {real === null ? (
          <Gauge pct={null} label="Real" sub={<span class="t-warn">No SOL, USDC or USDT pair</span>} />
        ) : (
          <Gauge pct={liquidity.claimedUsd > 0 ? (real / liquidity.claimedUsd) * 100 : null} tone={fake ? 't-warn' : undefined} reading={formatMoney(real, money)} label="Real of claimed" />
        )}
        <div class="xg-ruled-rows">{rows}</div>
      </div>
      {liquidity.pools.map((pool) => {
        const [lock, good] = lockLine(pool);
        return (
          <div key={pool.address} class="xg-pool-card">
            <div class="head">
              <a href={geckoTerminalPoolUrl(pool.address)} target="_blank" rel="noopener noreferrer" title={`Open ${pool.name} on GeckoTerminal`}>
                {pool.name}
                <Icon name="external" size={12} />
              </a>
              <b>{formatMoney(pool.reserveUsd, money)}</b>
            </div>
            <div class="xg-ruled-rows">
              <Row icon="swap" label={formatDexName(pool.dex)} tone={pool.createdAt === null ? 't-faint' : undefined}>
                {pool.createdAt !== null ? `opened ${formatUtcTime(pool.createdAt)} UTC` : '—'}
              </Row>
              <Row icon="droplet" iconTone={looksFake(pool) ? 't-warn' : undefined} label="Real" tone={looksFake(pool) ? 't-warn' : undefined}>
                {pool.referenceUsd === null ? 'No SOL, USDC or USDT side' : `${formatMoney(pool.referenceUsd, money)} SOL, USDC or USDT`}
              </Row>
              <Row icon="lock" iconTone={good ? 't-up' : undefined} label="Lock" tone={good ? 't-up' : undefined}>
                {lock}
              </Row>
              <Row icon="wallet" label="Pool address">
                <CopyAddress address={pool.address} label="pool address" />
              </Row>
            </div>
          </div>
        );
      })}
    </section>
  );
}
