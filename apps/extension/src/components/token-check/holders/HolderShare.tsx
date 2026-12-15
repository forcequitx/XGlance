import type { TokenCheck } from '@xglance/shared/api';
import { formatAmount, formatCount, formatShare } from '@xglance/shared/format';

import { EmptyState } from '@/components/token-check/EmptyState';
import { Figures } from '@/components/token-check/Figures';
import { Pill, Section } from '@/components/token-check/Section';
import { isPool, poolSupplyPct, supplyConcentration, supplyParts, type SupplyPartKind } from '@/lib/holders';

const PART_COLORS: Record<SupplyPartKind, string> = { pool: 'var(--share-pool)', wallets: 'var(--share-wallets)', ranks11to20: 'var(--share-ranks11to20)', ranks21to40: 'var(--share-ranks21to40)', rest: 'var(--share-rest)' };

/** Who holds the supply: the holder count over one bar split by share and its legend, with how concentrated it is as the pill;
then a section of the total supply, what the top 10 and the pool hold, and the largest wallet, in tokens and as a share. */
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
  const topHolders = check.topHolders;
  const poolAmount = topHolders?.filter(isPool).reduce((sum, h) => sum + h.amount, 0) ?? 0;
  const largest = topHolders?.find((h) => !isPool(h));
  return (
    <>
      <Section icon="pie" title="Share held" index={1} pill={concentration && <Pill tone={concentration.tone}>{concentration.label}</Pill>}>
        <div class="xg-big">
          <b>{formatCount(holders)}</b>
          <span>holders</span>
        </div>
        <div class="xg-share-bar" aria-hidden="true">
          {parts
            .filter((part) => part.pct > 0)
            .map((part) => (
              <i key={part.kind} style={{ flexGrow: part.pct, background: PART_COLORS[part.kind] }} />
            ))}
        </div>
        <div class="xg-legend">
          {parts.map((part) => (
            <div key={part.kind}>
              <i style={{ background: PART_COLORS[part.kind] }} />
              <span>{part.label}</span>
              <b>{formatShare(part.pct)}</b>
            </div>
          ))}
        </div>
      </Section>
      <Section icon="coins" title="Supply" index={2}>
        <Figures
          figures={[
            { label: 'Total supply', value: formatAmount(check.token.supply), sub: check.token.symbol },
            ...(topHolders ? [{ label: 'Top 10 hold', value: formatAmount(topHolders.reduce((sum, h) => sum + h.amount, 0)), sub: formatShare(check.token.spread?.top10) }] : []),
            ...(poolAmount > 0 ? [{ label: 'Liquidity pool', value: formatAmount(poolAmount), sub: formatShare(poolSupplyPct(check)) }] : []),
            ...(largest ? [{ label: 'Largest wallet', value: formatAmount(largest.amount), sub: formatShare(largest.pct) }] : []),
          ]}
        />
      </Section>
    </>
  );
}
