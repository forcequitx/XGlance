import type { TokenCheck } from '@xglance/shared/api';
import { capitalize, formatDuration, formatMoney, formatPrice, formatShare, type Money } from '@xglance/shared/format';
import { VERDICT } from '@xglance/shared/verdict';
import type { ComponentChildren } from 'preact';

import { Icon } from '@/components/Icon';
import { PriceText } from '@/components/PriceText';
import { top10WalletsPct } from '@/lib/holders';
import { formatRealLiquidityPct, hasBadLiquidity, liquidityState, realLiquidityPct } from '@/lib/liquidity';
import { verdictSentence } from '@/lib/verdict';

/** Real liquidity: SOL, USDC and USDT backing against a balanced pool (100% when half the claim is real), and that amount: 100% · $137.28K. */
function realLiquidityText(check: TokenCheck, money: Money): string {
  const liquidity = check.liquidity;
  if (!liquidity) return '—';
  if (liquidity.referenceUsd === null) return 'None';
  const pct = realLiquidityPct(check);
  return `${pct === null ? 'Unknown' : capitalize(formatRealLiquidityPct(pct))} · ${formatMoney(liquidity.referenceUsd, money)}`;
}

/** The figures in mirrored pairs on a centre spine: even ones left of it and aligned to it, odd ones right of it; an odd last
figure is centred across both. Labels and values share their rows through subgrid. */
function MirrorFigures({ figures }: { figures: Array<{ label: string; value: ComponentChildren; tone?: string }> }) {
  return (
    <dl class="xg-mirror">
      {figures.map((figure, i) => (
        <div key={figure.label} class={figures.length % 2 && i === figures.length - 1 ? 'mid' : i % 2 ? 'right' : 'left'}>
          <dt>{figure.label}</dt>
          <dd class={figure.tone ?? ''}>{figure.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Prices at the post, now and at the peak, real liquidity, the top 10 wallets and tokens sharing the ticker as mirrored pairs,
then the verdict in words under its icon, then CoinGecko's notice on the coin. The notice shows only when the token is that
listed coin, never on a copy of it. */
export function OverviewPane({ check, money }: { check: TokenCheck; money: Money }) {
  const price = check.price;
  const wallets = top10WalletsPct(check);
  const rose = price.peak !== null && price.atPost !== null && price.peakAt !== null && price.peak > price.atPost;
  const others = check.origin.sameTickerCount - 1;
  const notice = check.origin.verdict === 'original' ? check.origin.listed?.notice : null;
  const verdict = VERDICT[check.origin.verdict];
  return (
    <section class="xg-overview" aria-label="Overview">
      <MirrorFigures
        figures={[
          { label: 'At post', value: <PriceText text={formatPrice(price.atPost, money)} /> },
          { label: 'Now', value: <PriceText text={formatPrice(price.now, money)} /> },
          { label: rose ? `Peak · ${price.peakAt! - check.postedAt < 3600 ? 'in the first hour' : `${formatDuration(check.postedAt, price.peakAt!)} after`}` : 'Peak', value: <PriceText text={formatPrice(price.peak, money)} /> },
          { label: 'Real liquidity', value: realLiquidityText(check, money), tone: hasBadLiquidity(check) ? 't-warn' : liquidityState(check) === 'ok' ? 't-up' : undefined },
          ...(wallets !== null ? [{ label: 'Top 10 wallets', value: formatShare(wallets) }] : []),
          { label: 'Same ticker', value: others > 0 ? `At least ${others} other${others === 1 ? '' : 's'}` : 'No others found' },
        ]}
      />
      <div class="xg-verdict">
        <span class={`xg-verdict-ring t-${verdict.tone}`} title={verdict.title}>
          <Icon name={verdict.icon} size={16} label={verdict.title} />
        </span>
        <p>{verdictSentence(check)}</p>
        {notice && (
          <p class="xg-notice">
            <Icon name="alert" size={14} />
            <b>CoinGecko notice:</b> {notice}
          </p>
        )}
      </div>
    </section>
  );
}
