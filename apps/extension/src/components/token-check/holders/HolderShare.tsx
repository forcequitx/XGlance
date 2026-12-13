import type { TokenCheck } from '@xglance/shared/api';
import { formatAmount, formatCount, formatShare } from '@xglance/shared/format';

import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/token-check/EmptyState';
import { holderCountFontSize, isPool, poolSupplyPct, supplyConcentration, supplyParts, type SupplyPartKind } from '@/lib/holders';

const PART_COLORS: Record<SupplyPartKind, string> = { pool: 'var(--share-pool)', wallets: 'var(--share-wallets)', ranks11to20: 'var(--share-ranks11to20)', ranks21to40: 'var(--share-ranks21to40)', rest: 'var(--share-rest)' };
const RADIUS = 57;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Total supply, what the top 10 and the pool hold, and the largest wallet, in tokens and as a share of supply. */
function SupplyFigures({ check }: { check: TokenCheck }) {
  const topHolders = check.topHolders;
  const poolAmount = topHolders?.filter(isPool).reduce((sum, h) => sum + h.amount, 0) ?? 0;
  const largest = topHolders?.find((h) => !isPool(h));
  return (
    <div class="xg-supply-figures">
      <div>
        <span>Total supply</span>
        <b>{formatAmount(check.token.supply)}</b>
        <small>{check.token.symbol}</small>
      </div>
      {topHolders && (
        <div>
          <span>Top 10 hold</span>
          <b>{formatAmount(topHolders.reduce((sum, h) => sum + h.amount, 0))}</b>
          <small>{formatShare(check.token.spread?.top10)}</small>
        </div>
      )}
      {poolAmount > 0 && (
        <div>
          <span>Liquidity pool</span>
          <b>{formatAmount(poolAmount)}</b>
          <small>{formatShare(poolSupplyPct(check))}</small>
        </div>
      )}
      {largest && (
        <div>
          <span>Largest wallet</span>
          <b>{formatAmount(largest.amount)}</b>
          <small>{formatShare(largest.pct)}</small>
        </div>
      )}
    </div>
  );
}

/** A donut of who holds the supply, with the holder count in the middle, its legend and how concentrated it is. */
export function HolderShare({ check, holders }: { check: TokenCheck; holders: number }) {
  const parts = supplyParts(check);
  if (!parts.length) {
    return (
      <EmptyState icon="users" title="No supply split yet">
        CoinGecko has not worked out how this token’s supply is spread across holders yet.
      </EmptyState>
    );
  }
  const concentration = supplyConcentration(check);
  let offset = 0;
  const arcs = parts
    .filter((part) => part.pct > 0)
    .map((part, i) => {
      const length = (part.pct / 100) * CIRCUMFERENCE;
      const arc = <circle key={part.kind} class="arc" cx="75" cy="75" r={RADIUS} style={{ '--arc-length': Math.max(0.6, length - 2), '--arc-offset': -offset, stroke: PART_COLORS[part.kind], animationDelay: `${i * 90}ms` }} />;
      offset += length;
      return arc;
    });
  return (
    <div class="xg-box xg-share-box">
      <div class="xg-share">
        <div class="xg-donut">
          <svg width="150" height="150" viewBox="0 0 150 150" aria-hidden="true">
            <circle cx="75" cy="75" r={RADIUS} fill="none" stroke="var(--line)" stroke-width="18" />
            {arcs}
          </svg>
          <div class="mid">
            <b style={{ fontSize: `${holderCountFontSize(holders)}px` }}>{formatCount(holders)}</b>
            <span>holders</span>
          </div>
        </div>
        <div class="xg-legend">
          {parts.map((part) => (
            <div key={part.kind}>
              <i style={{ background: PART_COLORS[part.kind] }} />
              {part.label}
              <b>{formatShare(part.pct)}</b>
            </div>
          ))}
          {concentration && (
            <p>
              <span class={`xg-concentration ${concentration.tone}`}>
                <Icon name={concentration.icon} size={12} />
                {concentration.label}
              </span>
            </p>
          )}
        </div>
      </div>
      <SupplyFigures check={check} />
    </div>
  );
}
