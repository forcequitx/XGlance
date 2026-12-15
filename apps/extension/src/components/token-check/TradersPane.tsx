import type { LinkedWallets, TokenActivity, TopTrader } from '@xglance/shared/api';
import { formatCount, formatSignedMoney, type Money } from '@xglance/shared/format';

import { signClass } from '@/lib/tone';

import { CopyAddress } from './CopyAddress';
import { EmptyState } from './EmptyState';
import { Figures } from './Figures';
import { Pill, Section } from './Section';
import type { Lookup } from './useLookup';

/** The top traders in one section: their realised total as the pill, the wallets that never bought here or sold more than they
bought as figures, then a table of each trader's trades and profit; the author's own wallets carry the author's handle on a line
of their own under the row. */
function TradersTable({ traders, ownWallets, handle, money }: { traders: TopTrader[]; ownWallets: Set<string>; handle: string; money: Money }) {
  /** Null when a trader's realised profit is not reported, since a sum without it would read too low. */
  const realised = traders.every((t) => t.realizedUsd !== null) ? traders.reduce((sum, t) => sum + t.realizedUsd!, 0) : null;
  const neverBought = traders.filter((t) => t.buys === 0).length;
  /** Wallets that sold more tokens than they bought in trades they signed: the rest came in by transfer or in trades another wallet
  signed for them, such as a trading bot. Shown only when it adds wallets to the ones that never bought. */
  const soldMore = traders.filter((t) => t.sold > t.bought).length;
  const counts = [...(neverBought ? [{ label: 'Never bought here', value: `${neverBought} of ${traders.length}` }] : []), ...(soldMore > neverBought ? [{ label: 'Sold more than bought', value: `${soldMore} of ${traders.length}` }] : [])];
  const realisedTone = !realised ? null : realised > 0 ? 'up' : 'down';
  return (
    <Section
      icon="ranking"
      title={`Top ${traders.length} traders`}
      pill={<Pill tone={realisedTone}>{realised === null ? 'Realised: not reported' : `${formatSignedMoney(realised, money)} realised`}</Pill>}
    >
      {counts.length > 0 && <Figures figures={counts} />}
      <div class="xg-trader-table" role="table" aria-label="Top traders">
        <div role="row">
          <span role="columnheader">#</span>
          <span role="columnheader">
            Wallet<span class="narrow"> · buys / sells</span>
          </span>
          <span role="columnheader" class="wide">
            Buys / sells
          </span>
          <span role="columnheader">Realised</span>
          <span role="columnheader">Unrealised</span>
        </div>
        {traders.map((trader, i) => {
          const trades = `${formatCount(trader.buys)} / ${formatCount(trader.sells)}`;
          const own = ownWallets.has(trader.address);
          return (
            <div key={trader.address} role="row" class={own ? 'own' : ''}>
              <span role="cell" class="rank">
                {i + 1}
              </span>
              <span role="cell" class="who">
                <CopyAddress address={trader.address} label="wallet address" />
                <span class="narrow">{trades}</span>
              </span>
              <span role="cell" class="wide">
                {trades}
              </span>
              <b role="cell" class={signClass(trader.realizedUsd)}>
                {formatSignedMoney(trader.realizedUsd, money)}
              </b>
              <b role="cell" class={signClass(trader.unrealizedUsd)}>
                {formatSignedMoney(trader.unrealizedUsd, money)}
              </b>
              {own && (
                <span role="cell" class="own-line">
                  <span class="xg-own-tag">@{handle}</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/** The 10 traders with the highest realised profit from CoinGecko's beta data; the post author's own wallets among them carry
the author's handle. */
export function TradersPane({ activity, onRetry, linkedWallets, handle, money }: { activity: Lookup<TokenActivity>; onRetry: () => void; linkedWallets: Lookup<LinkedWallets>; handle: string; money: Money }) {
  if (activity.status === 'loading') return <EmptyState icon="trophy" title="Loading the top traders…" loading />;
  const traders = activity.status === 'ready' ? activity.value.traders : null;
  const ownWallets = new Set(linkedWallets.status === 'ready' ? linkedWallets.value.wallets.map((w) => w.address) : []);
  if (!traders && activity.status === 'ready' && activity.value.tradersTracked === false)
    return (
      <EmptyState icon="trophy" title="CoinGecko does not rank this token’s traders">
        It ranks the traders of tokens created after 1 September 2023 only, and of no stablecoin or wrapped token.
      </EmptyState>
    );
  /** Loading again helps only when a call failed; an answer without a list would come back the same. */
  if (!traders && (activity.status === 'failed' || activity.value.partial))
    return (
      <EmptyState icon="trophy" title="Top traders are not available right now" onRetry={onRetry}>
        The top traders did not load.
      </EmptyState>
    );
  if (!traders)
    return (
      <EmptyState icon="trophy" title="No top traders from CoinGecko">
        CoinGecko answered without a list of this token’s traders.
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
