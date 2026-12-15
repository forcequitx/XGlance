import type { TokenCheck } from '@xglance/shared/api';
import { formatElapsed, formatPercent, formatPrice, formatUtcTime, percentChange, type Money } from '@xglance/shared/format';
import { useEffect, useRef, useState } from 'preact/hooks';

import { CoinGeckoLogo } from '@/components/CoinGeckoLogo';
import { Delta } from '@/components/Delta';
import { Icon } from '@/components/Icon';
import { BrandMark, Wordmark } from '@/components/Logo';
import { PriceChart, type ChartPoint } from '@/components/PriceChart';
import { Tabs, type TabItem } from '@/components/Tabs';
import { TokenMark } from '@/components/TokenMark';
import { VerdictMark } from '@/components/Verdict';
import { geckoTerminalPoolUrl } from '@/lib/config';
import { priceMove } from '@/lib/tone';

import { BuyersPane } from './BuyersPane';
import { HoldersPane } from './holders/HoldersPane';
import { OverviewPane } from './OverviewPane';
import { PoolsPane } from './PoolsPane';
import { PosterPane } from './PosterPane';
import { SafetyPane } from './SafetyPane';
import { SaveControl } from './SaveControl';
import { TradersPane } from './TradersPane';
import { useLinkedWallets, useTokenActivity } from './useLookup';

type Tab = 'overview' | 'safety' | 'holders' | 'traders' | 'buyers' | 'poster' | 'pools';
const TABS: Array<TabItem<Tab>> = [
  { key: 'overview', label: 'Overview', icon: 'trendUp' },
  { key: 'safety', label: 'Safety', icon: 'shield' },
  { key: 'holders', label: 'Holders', icon: 'users' },
  { key: 'traders', label: 'Traders', icon: 'trophy' },
  { key: 'buyers', label: 'Buyers', icon: 'cart' },
  { key: 'poster', label: 'Poster', icon: 'wallet' },
  { key: 'pools', label: 'Pools', icon: 'swap' },
];

/** The open token check: the brand, the token and the close button in one row, the change since the post centred over its price
chart, the author and the check's age under it, seven tabs in one segmented track, then the data source. Holder history, top
traders and the author's wallets load when it opens; the author's trades load when the Poster tab opens. `focusToggle` moves focus
to the close button. */
export function TokenCheckFull({ check, money, onClose, focusToggle }: { check: TokenCheck; money: Money; onClose: () => void; focusToggle: boolean }) {
  const [tab, setTab] = useState<Tab>('overview');
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusToggle) closeButton.current?.focus();
  }, []);
  const [activity, retryActivity] = useTokenActivity(check.token.mint);
  const [linkedWallets, retryLinkedWallets] = useLinkedWallets(check.handle);
  const price = check.price;
  const change = percentChange(price.atPost, price.now);
  const mainPool = check.liquidity?.mainPool;
  /** The chart point the reader is on; the change above the chart then shows that point instead of now. */
  const [scrub, setScrub] = useState<ChartPoint | null>(null);
  const changeAt = (point: ChartPoint) => percentChange(price.atPost, point[1]);
  const describe = (point: ChartPoint) => {
    const pct = changeAt(point);
    return `${formatUtcTime(point[0])} UTC, ${formatPrice(point[1], money)}${pct === null ? '' : `, ${formatPercent(pct)} since the post`}`;
  };
  return (
    <div class="xg-check" data-move={priceMove(change)}>
      <div class="xg-hero">
        <div class="xg-hero-top">
          <span class="xg-brand">
            <BrandMark size={20} />
            <Wordmark />
          </span>
          <span class="xg-identity">
            <TokenMark check={check} size={22} />
            <span class="symbol" title={`$${check.token.symbol}`}>${check.token.symbol}</span>
            <VerdictMark check={check} />
          </span>
          <button ref={closeButton} type="button" class="xg-toggle" onClick={onClose} aria-expanded="true" aria-label="Hide details" title="Hide details">
            <Icon name="chevronUp" size={16} />
          </button>
        </div>
        <div class="xg-change">
          {scrub ? (
            <>
              <Delta pct={changeAt(scrub)} size={36} />
              <small>
                at {formatUtcTime(scrub[0])} UTC · {formatPrice(scrub[1], money)}
              </small>
            </>
          ) : (
            <>
              <Delta pct={change} size={36} />
              <small>since the post · {formatElapsed(check.postedAt)} ago</small>
            </>
          )}
        </div>
        {price.series.length > 1 ? <PriceChart series={price.series} postedAt={check.postedAt} height={64} onScrub={setScrub} describe={describe} /> : <div class="xg-no-chart">No trades since the post yet, so there is no price line to draw.</div>}
        <div class="xg-hero-foot">
          <span>
            <Icon name="chat" size={14} />@{check.handle}
          </span>
          <span>
            <Icon name="clock" size={14} />
            checked {formatElapsed(check.checkedAt)} ago
          </span>
        </div>
      </div>
      <Tabs items={TABS} selected={tab} onSelect={setTab} look="segment" label={`$${check.token.symbol} token check`}>
        {tab === 'overview' && <OverviewPane check={check} money={money} />}
        {tab === 'safety' && <SafetyPane check={check} />}
        {tab === 'holders' && <HoldersPane check={check} activity={activity} onRetry={retryActivity} />}
        {tab === 'traders' && <TradersPane activity={activity} onRetry={retryActivity} linkedWallets={linkedWallets} handle={check.handle} money={money} />}
        {tab === 'buyers' && <BuyersPane check={check} money={money} />}
        {tab === 'poster' && <PosterPane check={check} activity={activity} linkedWallets={linkedWallets} onRetryWallets={retryLinkedWallets} money={money} />}
        {tab === 'pools' && <PoolsPane liquidity={check.liquidity} launchCurveEndedAt={check.token.launchCurveEndedAt} postedAt={check.postedAt} money={money} />}
      </Tabs>
      <div class="xg-footer">
        <span class="xg-source">
          Data provided by
          <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer" title="CoinGecko">
            <CoinGeckoLogo height={16} />
          </a>
        </span>
        <span class="xg-footer-actions">
          <SaveControl check={check} />
          {mainPool && (
            <a href={geckoTerminalPoolUrl(mainPool.address)} target="_blank" rel="noopener noreferrer">
              GeckoTerminal
              <Icon name="external" size={11} />
            </a>
          )}
        </span>
      </div>
    </div>
  );
}
