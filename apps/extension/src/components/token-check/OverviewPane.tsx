import type { TokenCheck } from '@xglance/shared/api';
import { formatDuration, formatMoney, formatPrice, formatShare, type Money } from '@xglance/shared/format';
import type { ComponentChildren } from 'preact';

import { PriceText } from '@/components/PriceText';
import { top10WalletsPct } from '@/lib/holders';
import { hasBadLiquidity, liquidityState, realLiquidityPct } from '@/lib/liquidity';
import { verdictSentence } from '@/lib/verdict';

function Figure({ label, tone, children }: { label: string; tone?: string; children: ComponentChildren }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd class={tone ? `t-${tone}` : ''}>{children}</dd>
    </div>
  );
}

/** Real liquidity: SOL, USDC and USDT backing against a balanced pool (100% when half the claim is real), and that amount: 100% · $137.28K. */
function realLiquidityText(check: TokenCheck, money: Money): string {
  const liquidity = check.liquidity;
  if (!liquidity) return '—';
  if (liquidity.referenceUsd === null) return 'None';
  const pct = realLiquidityPct(check);
  return `${pct === null ? 'Unknown' : pct < 1 ? 'Under 1%' : `${pct}%`} · ${formatMoney(liquidity.referenceUsd, money)}`;
}

/** Prices at the post, now and at the peak, real liquidity, the top 10 wallets, tokens sharing the ticker, and the verdict in words,
in one tile. */
export function OverviewPane({ check, money }: { check: TokenCheck; money: Money }) {
  const price = check.price;
  const wallets = top10WalletsPct(check);
  const rose = price.peak !== null && price.atPost !== null && price.peakAt !== null && price.peak > price.atPost;
  const others = check.origin.sameTickerCount - 1;
  return (
    <section class="xg-box xg-overview" aria-label="Overview">
      <dl class="xg-figures">
        <Figure label="At post">
          <PriceText text={formatPrice(price.atPost, money)} />
        </Figure>
        <Figure label="Now">
          <PriceText text={formatPrice(price.now, money)} />
        </Figure>
        <Figure label={rose ? `Peak · ${price.peakAt! - check.postedAt < 3600 ? 'in the first hour' : `${formatDuration(check.postedAt, price.peakAt!)} after`}` : 'Peak'}>
          <PriceText text={formatPrice(price.peak, money)} />
        </Figure>
        <Figure label="Real liquidity" tone={hasBadLiquidity(check) ? 'warn' : liquidityState(check) === 'ok' ? 'up' : undefined}>
          {realLiquidityText(check, money)}
        </Figure>
        {wallets !== null && <Figure label="Top 10 wallets">{formatShare(wallets)}</Figure>}
        <Figure label="Same ticker">{others > 0 ? `At least ${others} other${others === 1 ? '' : 's'}` : 'No others found'}</Figure>
      </dl>
      <p class="xg-verdict-text">{verdictSentence(check)}</p>
    </section>
  );
}
