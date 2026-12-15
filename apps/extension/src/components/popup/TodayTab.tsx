import { BRAND } from '@xglance/shared/brand';
import { formatElapsed, formatPrice, percentChange, type Money } from '@xglance/shared/format';
import { xPostUrl } from '@xglance/shared/x-post';
import { useEffect, useState } from 'preact/hooks';

import { CoinGeckoLogo } from '@/components/CoinGeckoLogo';
import { Delta } from '@/components/Delta';
import { Icon, type IconName } from '@/components/Icon';
import { PriceText } from '@/components/PriceText';
import { TokenMark } from '@/components/TokenMark';
import { VerdictChip } from '@/components/Verdict';
import { X_HOME_URL } from '@/lib/config';
import { formatRealLiquidityPct, realLiquidityPct } from '@/lib/liquidity';
import type { SeenCheck } from '@/lib/storage';
import type { TodayStats } from '@/lib/today-stats';

/** How XGlance works, for the first run, each step with its icon. */
const STEPS: Array<[IconName, string]> = [
  ['xLogo', 'Open X and scroll as usual.'],
  ['search', `${BRAND} spots posts that name a Solana token.`],
  ['shield', 'Read the check under the post before you buy.'],
];
/** How long each step stays in the carousel before the next one slides in. */
const STEP_MS = 2500;

/** The first-run steps one at a time in a card that slides to the next on its own, with a dot to pick each step. It holds while
the pointer or focus is on it and stops once a dot is picked; with reduced motion the steps change only when a dot is picked. */
function StepCarousel() {
  const [shown, setShown] = useState(0);
  const [held, setHeld] = useState(false);
  const [picked, setPicked] = useState(false);
  useEffect(() => {
    if (held || picked || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setShown((shown + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(timer);
  }, [shown, held, picked]);
  return (
    <div class="carousel" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocusIn={() => setHeld(true)} onFocusOut={() => setHeld(false)}>
      <div class="carousel-view">
        <ol class="carousel-track" style={{ transform: `translateX(${-100 * shown}%)` }}>
          {STEPS.map(([icon, text], i) => (
            <li key={icon} aria-hidden={i !== shown}>
              <span class="carousel-ring">
                <Icon name={icon} size={22} />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </div>
      <div class="carousel-dots">
        {STEPS.map(([icon], i) => (
          <button key={icon} type="button" class={i === shown ? 'on' : ''} aria-label={`Step ${i + 1}`} aria-current={i === shown ? 'step' : undefined} onClick={() => {
              setPicked(true);
              setShown(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** One of today's counts: an icon, the number, and what it counts; a count above zero takes `tone`. */
function Stat({ icon, value, label, tone = '' }: { icon: IconName; value: number; label: string; tone?: string }) {
  return (
    <div>
      <Icon name={icon} size={15} />
      <b class={value ? tone : ''}>{value}</b>
      <small>{label}</small>
    </div>
  );
}

/** Today's counts and the newest check, linked to its post; the steps to start while there are no checks. */
export function TodayTab({ history, stats, money }: { history: SeenCheck[]; stats: TodayStats; money: Money }) {
  const check = history[0]?.check;
  if (!check) {
    return (
      <div class="stack-y">
        <StepCarousel />
        <a class="button outline carousel-open" href={X_HOME_URL} target="_blank" rel="noopener noreferrer">
          <Icon name="xLogo" size={14} />
          Open X
          <Icon name="arrowUpRight" size={14} />
        </a>
      </div>
    );
  }
  const { price } = check;
  const liquidity = realLiquidityPct(check);
  return (
    <div class="stack-y">
      <div class="stats">
        <Stat icon="eye" value={stats.total} label={stats.total === 1 ? 'check today' : 'checks today'} />
        <Stat icon="alert" value={stats.copies} label={stats.copies === 1 ? 'copy caught' : 'copies caught'} tone="t-warn" />
        <Stat icon="dropSlash" value={stats.badLiquidity} label="fake or empty" tone="t-down" />
      </div>
      <a class="feature" href={xPostUrl(check.handle, check.postId)} target="_blank" rel="noopener noreferrer">
        <span class="feature-top">
          <TokenMark check={check} size={30} />
          <span class="symbol" title={`$${check.token.symbol}`}>${check.token.symbol}</span>
          <VerdictChip check={check} />
          <Delta pct={percentChange(price.atPost, price.now)} size={21} />
        </span>
        <span class="feature-meta">
          @{check.handle} · posted {formatElapsed(check.postedAt)} ago{liquidity !== null && ` · real liquidity ${formatRealLiquidityPct(liquidity)}`}
        </span>
        <span class="prices">
          <span>
            At post
            <b>
              <PriceText text={formatPrice(price.atPost, money)} />
            </b>
          </span>
          <span>
            Checked {formatElapsed(check.checkedAt)} ago
            <b>
              <PriceText text={formatPrice(price.now, money)} />
            </b>
          </span>
        </span>
      </a>
      <p class="today-source">
        Data provided by
        <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer" title="CoinGecko">
          <CoinGeckoLogo height={14} />
        </a>
      </p>
    </div>
  );
}
