import { TRADE_WINDOWS, type LiquidityFacts, type PoolFacts, type TradeWindow, type WindowTrades } from '@xglance/shared/api';
import { formatCount, formatDexName } from '@xglance/shared/format';
import { useState } from 'preact/hooks';

import { EmptyState } from './EmptyState';

const WINDOW_LABELS: Record<TradeWindow, string> = { m5: '5 min', m15: '15 min', m30: '30 min', h1: '1 hour', h6: '6 hours', h24: '24 hours' };

/** Each top pool's unique buyers and sellers, and its buys and sells, in the window chosen, as CoinGecko counted them when the
check ran. */
export function BuyersPane({ liquidity }: { liquidity: LiquidityFacts | null }) {
  const [span, setSpan] = useState<TradeWindow>('h1');
  const pools = (liquidity?.pools ?? []).filter((pool) => pool.trades);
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
  return (
    <section class="xg-box xg-buyers" aria-label="Buyers">
      <div class="xg-buyers-windows" role="group" aria-label="Time window">
        {TRADE_WINDOWS.map((key) => (
          <button key={key} type="button" class={key === span ? 'on' : ''} aria-pressed={key === span} onClick={() => setSpan(key)}>
            {WINDOW_LABELS[key]}
          </button>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th>Pool</th>
            <th>Buyers</th>
            <th>Sellers</th>
            <th>Buys</th>
            <th>Sells</th>
          </tr>
        </thead>
        <tbody>
          {pools.map((pool) => (
            <tr key={pool.address}>
              <td>
                <b>{pool.name}</b>
                <small>{formatDexName(pool.dex)}</small>
              </td>
              <td class="t-up">{cell(pool, 'buyers')}</td>
              <td class="t-down">{cell(pool, 'sellers')}</td>
              <td>{cell(pool, 'buys')}</td>
              <td>{cell(pool, 'sells')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
