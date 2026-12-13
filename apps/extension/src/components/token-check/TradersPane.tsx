import type { LinkedWallets, TokenActivity, TopTrader } from '@xglance/shared/api';
import { formatCount, formatSignedMoney, type Money } from '@xglance/shared/format';

import { signClass } from '@/lib/tone';

import { Caption } from './Caption';
import { CopyAddress } from './CopyAddress';
import { EmptyState } from './EmptyState';
import type { Lookup } from './useLookup';

/** The top traders with their trades and profit; the author's own wallets carry the author's handle. */
function TradersTable({ traders, ownWallets, handle, money }: { traders: TopTrader[]; ownWallets: Set<string>; handle: string; money: Money }) {
  /** Null when a trader's realised profit is not reported, since a sum without it would read too low. */
  const realised = traders.every((t) => t.realizedUsd !== null) ? traders.reduce((sum, t) => sum + t.realizedUsd!, 0) : null;
  const neverBought = traders.filter((t) => t.buys === 0).length;
  return (
    <section class="xg-box xg-traders" aria-label="Top traders">
      <Caption
        spread
        figures={[
          ...(neverBought ? [{ label: 'Never bought here', value: `${neverBought} of ${traders.length}` }] : []),
          { label: `Top ${traders.length} realised`, value: realised === null ? 'Not reported' : formatSignedMoney(realised, money), tone: realised === null ? undefined : signClass(realised) },
        ]}
      />
      <table class="xg-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Wallet</th>
            <th>Buys / sells</th>
            <th>Realised</th>
            <th>Unrealised</th>
          </tr>
        </thead>
        <tbody>
          {traders.map((trader, i) => (
            <tr key={trader.address}>
              <td>{i + 1}</td>
              <td>
                <CopyAddress address={trader.address} label="wallet address" />
                {ownWallets.has(trader.address) && <span class="xg-own-tag">@{handle}</span>}
              </td>
              <td>
                {formatCount(trader.buys)} / {formatCount(trader.sells)}
              </td>
              <td class={signClass(trader.realizedUsd)}>{formatSignedMoney(trader.realizedUsd, money)}</td>
              <td class={signClass(trader.unrealizedUsd)}>{formatSignedMoney(trader.unrealizedUsd, money)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The 10 traders with the highest realised profit from CoinGecko's beta data; the post author's own wallets among them carry
the author's handle. */
export function TradersPane({ activity, linkedWallets, handle, money }: { activity: Lookup<TokenActivity>; linkedWallets: Lookup<LinkedWallets>; handle: string; money: Money }) {
  if (activity.status === 'loading') return <EmptyState icon="trophy" title="Loading the top traders…" loading />;
  const traders = activity.status === 'ready' ? activity.value.traders : null;
  const ownWallets = new Set(linkedWallets.status === 'ready' ? linkedWallets.value.wallets.map((w) => w.address) : []);
  if (!traders)
    return (
      <EmptyState icon="trophy" title="Top traders are not available right now">
        The top traders did not load. Open this token check again in a few minutes.
      </EmptyState>
    );
  if (!traders.length)
    return (
      <EmptyState icon="trophy" title="No traders yet">
        CoinGecko has not recorded any trades for this token yet.
      </EmptyState>
    );
  return <TradersTable traders={traders} ownWallets={ownWallets} handle={handle} money={money} />;
}
