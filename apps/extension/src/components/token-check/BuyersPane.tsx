import { BIG_TRADE_USD, TRADE_WINDOWS, type BigTradeTotals, type PoolFacts, type TokenCheck, type TradeWindow, type WindowTrades, type WindowVolume } from '@xglance/shared/api';
import { formatCount, formatDexName, formatMoney, type Money } from '@xglance/shared/format';
import { useState } from 'preact/hooks';

import { Icon } from '@/components/Icon';

import { EmptyState } from './EmptyState';
import { Figures, type Figure } from './Figures';
import { Pill, Section } from './Section';
import { useBigTrades } from './useLookup';

const WINDOW_LABELS: Record<TradeWindow, string> = { m5: '5 min', m15: '15 min', m30: '30 min', h1: '1 hour', h6: '6 hours', h24: '24 hours' };

/** USD bought and sold across the pools in one window. Dollars add up across pools, unlike wallets, which can trade in several.
Null when a pool does not report the window, since a sum without it would read too low. */
function windowVolume(pools: PoolFacts[], span: TradeWindow): WindowVolume | null {
  const volumes = pools.map((pool) => pool.volume?.[span]);
  if (volumes.some((v) => v === undefined)) return null;
  return volumes.reduce<WindowVolume>((sum, v) => ({ boughtUsd: sum.boughtUsd + v!.boughtUsd, soldUsd: sum.soldUsd + v!.soldUsd }), { boughtUsd: 0, soldUsd: 0 });
}

/** One side of the big trades: how many, then their sum and the largest. */
function bigTradesFigure(label: string, totals: BigTradeTotals, tone: string, truncated: boolean, money: Money): Figure {
  return {
    label,
    value: truncated ? `${formatCount(totals.count)}+` : formatCount(totals.count),
    tone: totals.count ? tone : undefined,
    sub: totals.largestUsd === null ? 'None' : `${formatMoney(totals.usd, money)} · largest ${formatMoney(totals.largestUsd, money)}`,
  };
}

/** Big buys and sells in all the token's pools in the hour after the post, loaded once the tab is open; the pill says while it
loads, when it failed, and while the hour still runs. */
function BigTradesSection({ check, money }: { check: TokenCheck; money: Money }) {
  const [lookup, retry] = useBigTrades(check);
  const pill =
    lookup.status === 'loading' ? <Pill>Loading</Pill> : lookup.status === 'failed' ? <Pill tone="down">Did not load</Pill> : lookup.value.to === null ? <Pill>So far</Pill> : undefined;
  return (
    <Section icon="clock" title={`Trades over ${formatMoney(BIG_TRADE_USD, money)} in the first hour after the post`} pill={pill} index={3}>
      {lookup.status === 'ready' ? (
        <Figures
          large
          figures={[
            bigTradesFigure('Big buys', lookup.value.buys, 't-up', lookup.value.truncated, money),
            bigTradesFigure('Big sells', lookup.value.sells, 't-down', lookup.value.truncated, money),
          ]}
        />
      ) : (
        <div class="xg-wait" role="status" aria-busy={lookup.status === 'loading'}>
          {lookup.status === 'loading' ? (
            <span class="xg-skeleton" aria-hidden="true">
              <i />
              <i />
            </span>
          ) : (
            <Icon name="alert" size={20} />
          )}
          <span>{lookup.status === 'loading' ? 'Loading the big trades…' : 'The big trades did not load.'}</span>
          {lookup.status === 'failed' && (
            <button type="button" class="xg-retry" onClick={retry}>
              <Icon name="arrowClockwise" size={14} />
              Try again
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

/** The time windows as equal buttons, then section cards: USD bought and sold in the chosen window across the top pools, each
pool's unique buyers and sellers and its buys and sells as CoinGecko counted them when the check ran, and the big trades in the
hour after the post. */
export function BuyersPane({ check, money }: { check: TokenCheck; money: Money }) {
  const [span, setSpan] = useState<TradeWindow>('h1');
  const pools = (check.liquidity?.pools ?? []).filter((pool) => pool.trades);
  if (!pools.length) {
    return (
      <EmptyState icon="cart" title="No buyer counts">
        CoinGecko reports no trade counts for this token’s pools.
      </EmptyState>
    );
  }
  const cell = (pool: PoolFacts, key: keyof WindowTrades) => {
    const value = pool.trades?.[span]?.[key];
    return value === undefined ? '—' : formatCount(value);
  };
  const volume = windowVolume(pools, span);
  const windowPill = <Pill icon="clock">{WINDOW_LABELS[span]}</Pill>;
  return (
    <>
      <div class="xg-switch windows" role="group" aria-label="Time window" style={{ '--n': TRADE_WINDOWS.length }}>
        {TRADE_WINDOWS.map((key) => (
          <button key={key} type="button" class={key === span ? 'on' : ''} aria-pressed={key === span} onClick={() => setSpan(key)}>
            {WINDOW_LABELS[key]}
          </button>
        ))}
      </div>
      <Section icon="swap" title="Volume" pill={windowPill} index={1}>
        <Figures
          large
          figures={[
            { label: 'Bought', value: volume ? formatMoney(volume.boughtUsd, money) : 'Not reported', tone: volume ? 't-up' : undefined },
            { label: 'Sold', value: volume ? formatMoney(volume.soldUsd, money) : 'Not reported', tone: volume ? 't-down' : undefined },
          ]}
        />
      </Section>
      <Section icon="stack" title="Pools" pill={windowPill} index={2}>
        <div class="xg-pool-counts" role="table" aria-label="Buyers and sellers per pool">
          <div role="row">
            <span role="columnheader">Pool</span>
            <span role="columnheader">Buyers</span>
            <span role="columnheader">Sellers</span>
            <span role="columnheader">Buys</span>
            <span role="columnheader">Sells</span>
          </div>
          {pools.map((pool) => (
            <div key={pool.address} role="row">
              <span role="cell">
                <b>{pool.name}</b>
                <small>{formatDexName(pool.dex)}</small>
              </span>
              <span role="cell" class="t-up">
                {cell(pool, 'buyers')}
              </span>
              <span role="cell" class="t-down">
                {cell(pool, 'sellers')}
              </span>
              <span role="cell">{cell(pool, 'buys')}</span>
              <span role="cell">{cell(pool, 'sells')}</span>
            </div>
          ))}
        </div>
      </Section>
      <BigTradesSection check={check} money={money} />
    </>
  );
}
