import type { Verdict } from '@xglance/shared/api';
import { formatCount, formatMoney, formatPercent, formatSignedCount } from '@xglance/shared/format';
import type { IconName } from '@xglance/shared/icons';

import { SAMPLE_CHECK as check } from '../lib/sample-check';
import { Icon } from './Icon';
import { Price } from './Price';
import { PriceLine } from './PriceLine';
import { VerdictChip } from './VerdictChip';

const VERDICTS: Verdict[] = ['original', 'copy', 'lookalike', 'unlisted'];

/** $TWO as CoinGecko lists it, and the four verdicts a check can give. */
export function VerdictVisual() {
  return (
    <div class="sheet">
      <div class="sheet-row v-row">
        <span class="sheet-token">
          <span class="token-dot">TW</span>
          <span>
            <b>${check.symbol}</b>
            <small>{check.name}</small>
          </span>
        </span>
        <VerdictChip verdict="original" />
      </div>
      <div class="sheet-row v-row">
        <span class="faint">Same ticker</span>
        <b>{check.sameTicker}</b>
      </div>
      <div class="verdict-row">
        {VERDICTS.map((verdict) => (
          <span key={verdict} class="v-pop">
            <VerdictChip verdict={verdict} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The move since the post over the price chart, with the price at the post and now. */
export function PriceVisual() {
  return (
    <div class="sheet price-sheet">
      <span class="sheet-move gain v-row">
        <Icon name="up" size={20} />
        {formatPercent(check.changePct)}
        <small>since the post</small>
      </span>
      <PriceLine height={70} />
      <div class="sheet-row v-row">
        <span>
          <small class="faint">At post</small> <Price usd={check.atPostUsd} />
        </span>
        <span>
          <small class="faint">Now</small> <Price usd={check.nowUsd} />
        </span>
      </div>
    </div>
  );
}

/** Each top pool's claimed liquidity as a track, with the SOL, USDC or USDT really in it filled in. */
export function LiquidityVisual() {
  const widest = Math.max(...check.pools.map((pool) => pool.claimedUsd));
  return (
    <div class="sheet">
      <div class="sheet-caption v-row">
        <span>
          Claimed: <b>{formatMoney(check.claimedLiquidityUsd)}</b>
        </span>
        <span>
          Real: <b>{formatMoney(check.realLiquidityUsd)}</b>
        </span>
      </div>
      {check.pools.map((pool) => (
        <div key={pool.dex} class="pool-row v-row">
          <span class="pool-name">
            {pool.pair} <small class="faint">{pool.dex}</small>
          </span>
          <span class="pool-track" style={{ inlineSize: `${(pool.claimedUsd / widest) * 100}%` }}>
            <span class="pool-real v-bar" style={{ inlineSize: `${(pool.realUsd / pool.claimedUsd) * 100}%` }} />
          </span>
          <small class="pool-figures">
            <b>{formatMoney(pool.realUsd)}</b> of {formatMoney(pool.claimedUsd)}
          </small>
        </div>
      ))}
    </div>
  );
}

const SAFETY: Array<{ icon: IconName; label: string; value: string; good?: boolean }> = [
  { icon: 'coins', label: 'Mint authority', value: 'Renounced', good: true },
  { icon: 'snowflake', label: 'Freeze authority', value: 'Renounced', good: true },
  { icon: 'wallet', label: 'Developer holds', value: check.developerHolds },
  { icon: 'shield', label: 'GeckoTerminal score', value: check.geckoTerminalScore, good: true },
];

/** Four of the six safety rows of $TWO's check (`x-check-safety.png` shows all six). */
export function SafetyVisual() {
  return (
    <div class="sheet">
      {SAFETY.map((row) => (
        <div key={row.label} class="sheet-row v-row">
          <span class="sheet-label">
            <Icon name={row.icon} size={15} />
            {row.label}
          </span>
          <b class={row.good ? 'gain' : undefined}>{row.value}</b>
        </div>
      ))}
    </div>
  );
}

/** The holder count now, and how it moved over a day and over all time. */
export function HoldersVisual() {
  return (
    <div class="sheet">
      <div class="sheet-row v-row">
        <span class="faint">Holders now</span>
        <b class="sheet-big">{formatCount(check.holders)}</b>
      </div>
      <div class="holder-tiles">
        <span class="holder-tile loss v-pop">
          <small>24 hours</small>
          <b>{formatSignedCount(check.holdersDay)}</b>
        </span>
        <span class="holder-tile gain v-pop">
          <small>All time</small>
          <b>{formatSignedCount(check.holdersAllTime)}</b>
        </span>
      </div>
    </div>
  );
}

/** The two windows the author's linked wallets are read in, either side of the post. The buy and sell marks are placed for the
drawing, not taken from $TWO's check. */
export function CallerVisual() {
  return (
    <div class="sheet">
      <span class="sheet-label v-row">
        <Icon name="wallet" size={15} />
        The author's linked wallets
      </span>
      <div class="timeline v-row">
        <span class="timeline-line v-bar" />
        <span class="timeline-mark buy v-pop" style={{ insetInlineStart: '22%' }}>
          Buy
        </span>
        <span class="timeline-post v-pop">Post</span>
        <span class="timeline-mark sell v-pop" style={{ insetInlineStart: '78%' }}>
          Sell
        </span>
      </div>
      <div class="sheet-row v-row">
        <small class="faint">30 days before the post</small>
        <small class="faint">Since the post</small>
      </div>
    </div>
  );
}
