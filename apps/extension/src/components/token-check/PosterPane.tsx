import type { LinkedWallet, LinkedWallets, TokenActivity, TokenCheck, WalletHolding, WalletTrade, WalletTradeHistory, WalletTransfer } from '@xglance/shared/api';
import { capitalize, formatAmount, formatDuration, formatNonZeroMoney, formatShare, formatShortAddress, formatSignedMoney, formatUtcTime, type Money } from '@xglance/shared/format';
import { useState } from 'preact/hooks';

import { Icon, type IconName } from '@/components/Icon';
import { Tabs } from '@/components/Tabs';
import { authorPositions, authorWallets, summarizeAuthorTrades, type AuthorPosition, type TradeTotals } from '@/lib/author';

import { CopyAddress } from './CopyAddress';
import { EmptyState } from './EmptyState';
import { Figures, type Figure } from './Figures';
import { Pill, Section, SectionLine } from './Section';
import { usePostTrades, type Lookup } from './useLookup';

/** "$122 · 3 buys", without the value when a trade has no price; "No buys" when there are none. */
function totalsLine(totals: TradeTotals, side: 'buy' | 'sell', money: Money): string {
  if (!totals.count) return `No ${side}s`;
  const count = `${totals.count} ${side}${totals.count === 1 ? '' : 's'}`;
  return totals.usd === null ? count : `${formatNonZeroMoney(totals.usd, money)} · ${count}`;
}

/** The wallet's rank among the token's top 10 holders and traders, for a wallet that has one: its share of the supply as a holder,
else its trader rank. */
function rankFigure({ holder, trader }: AuthorPosition, money: Money): Figure | null {
  if (holder) return { label: 'Rank', icon: 'trophy', value: formatShare(holder.pct), sub: `#${holder.rank} holder${trader ? ` · #${trader.rank} top trader` : ''}` };
  return trader ? { label: 'Rank', icon: 'trophy', value: `#${trader.rank}`, sub: `Top trader · ${formatSignedMoney(trader.realizedUsd, money)} realised` } : null;
}

/** The wallet's rank as a label and a value, for a wallet with no trades in the period: its holder rank and share of the supply,
else its rank among the top traders. */
function rankRow({ holder, trader }: AuthorPosition): [string, string] | null {
  if (holder) return ['Holder rank', `#${holder.rank} · ${formatShare(holder.pct)}`];
  return trader ? ['Trader rank', `#${trader.rank}`] : null;
}

/** One row of the list: a trade, or a transfer, which has no price. */
type ListRow = { at: number; label: string; icon: IconName; tone: string; amount: number; usd: number | null; signedByOther: boolean };

const tradeRow = (t: WalletTrade): ListRow => ({ ...t, label: t.side === 'buy' ? 'Buy' : 'Sell', icon: t.side === 'buy' ? 'arrowDownLeft' : 'arrowUpRight', tone: t.side === 'buy' ? 't-up' : 't-down' });
const transferRow = (t: WalletTransfer): ListRow => ({ ...t, label: t.direction === 'in' ? 'Received' : 'Sent', icon: t.direction === 'in' ? 'lineDown' : 'lineUp', tone: '', usd: null, signedByOther: false });

/** The wallet's trades and transfers oldest first, with the post marked where it falls among them; a trade another wallet signed
shows the robot icon. A long list scrolls with the tab's content. Times leave out the year, since the list spans at most 60 days in
time order and every column must fit a narrow card. */
function TradeList({ trades, transfers, postedAt, money }: { trades: WalletTrade[]; transfers: WalletTransfer[]; postedAt: number; money: Money }) {
  const list = [...trades.map(tradeRow), ...transfers.map(transferRow)].sort((a, b) => a.at - b.at);
  const postIndex = list.findIndex((row) => row.at >= postedAt);
  const rows = list.map((row, i) => (
    <div key={i} class="row">
      <span class={`kind ${row.tone}`}>
        <Icon name={row.icon} size={15} />
        {row.label}
      </span>
      <b>{formatAmount(row.amount)}</b>
      <span class="via">
        {row.signedByOther && (
          <>
            <span title="Signed by another wallet">
              <Icon name="robot" size={15} />
            </span>
            <span class="xg-sr-only">Signed by another wallet</span>
          </>
        )}
      </span>
      <span class="time">{formatUtcTime(row.at, { withYear: false })}</span>
      <b>{formatNonZeroMoney(row.usd, money)}</b>
    </div>
  ));
  rows.splice(postIndex < 0 ? rows.length : postIndex, 0, (
    <div key="post" class="post">
      <span>
        <Icon name="chat" size={15} />
        The post · {formatUtcTime(postedAt, { withYear: false })}
      </span>
    </div>
  ));
  return (
    <div class="xg-trade-list">{rows}</div>
  );
}

/** The wallet's address as a pill that copies it. */
const AddressPill = ({ address }: { address: string }) => (
  <span class="xg-pill address">
    <CopyAddress address={address} label="wallet address" />
  </span>
);

/** What the wallet holds of the token now, or None. */
const holdingAmount = (holding: WalletHolding) => (holding.amount > 0 ? formatAmount(holding.amount) : 'None');

/** The value of what the wallet holds; null when it holds none or CoinGecko has no price for it. */
const holdingValue = (holding: WalletHolding, money: Money) => (holding.amount > 0 && holding.usd !== null ? formatNonZeroMoney(holding.usd, money) : null);

/** "Received 9.41M from other addresses · sent 1.2M to other addresses", or null when the wallet moved none by transfer. */
function transfersLine({ received, sent }: { received: TradeTotals; sent: TradeTotals }): string | null {
  const parts = [received.count ? `received ${formatAmount(received.amount)} from other addresses` : null, sent.count ? `sent ${formatAmount(sent.amount)} to other addresses` : null].filter((part) => part !== null);
  return parts.length ? capitalize(parts.join(' · ')) : null;
}

/** One wallet as three sections (what its movements say about the post, its position, then each trade and transfer), as one
section with a small table when it has none in the period, or as a warning with Try again when its trades did not load.
`periodOpen` is true while the period still runs to now, before 30 days after the post; `index` orders the opening animation. */
function WalletCard({ position, history, check, periodOpen, money, index, onRetry }: { position: AuthorPosition; history: WalletTradeHistory | undefined; check: TokenCheck; periodOpen: boolean; money: Money; index: number; onRetry: () => void }) {
  const periodEnd = periodOpen ? 'now' : '30 days after it';
  const creator = position.creator && (
    <SectionLine icon="seal" tone="warn">
      Created this token
    </SectionLine>
  );
  const trades = history?.trades;
  if (!trades)
    return (
      <Section icon="alert" warn title="Trades did not load" pill={<AddressPill address={position.address} />} index={index} tall>
        {creator}
        <button type="button" class="xg-retry" onClick={onRetry}>
          <Icon name="arrowClockwise" size={14} />
          Try again
        </button>
      </Section>
    );
  const symbol = check.token.symbol;
  const { holding, transfers } = history;
  if (!trades.length && !transfers.length) {
    const rank = rankRow(position);
    return (
      <Section icon="wallet" title={`No trades of $${symbol}`} index={index} tall>
        <div class="xg-key-values">
          <div>
            <Icon name="wallet" size={16} />
            <span>Wallet</span>
            <CopyAddress address={position.address} label="wallet address" />
          </div>
          <div>
            <Icon name="history" size={16} />
            <span>30 days before the post</span>
            <b>None</b>
          </div>
          <div>
            <Icon name="clock" size={16} />
            <span>{periodOpen ? 'Since the post' : '30 days after the post'}</span>
            <b>None</b>
          </div>
          {rank && (
            <div>
              <Icon name="trophy" size={16} />
              <span>{rank[0]}</span>
              <b>{rank[1]}</b>
            </div>
          )}
          {holding && (
            <div>
              <Icon name="coins" size={16} />
              <span>Holds now</span>
              <b>{[holdingAmount(holding), holdingValue(holding, money)].filter((part) => part !== null).join(' · ')}</b>
            </div>
          )}
          {position.creator && (
            <div>
              <Icon name="seal" size={16} />
              <span>Created this token</span>
              <b>Yes</b>
            </div>
          )}
        </div>
      </Section>
    );
  }
  const { postedAt } = check;
  const summary = summarizeAuthorTrades(trades, transfers, postedAt);
  /** With part of the movements missing, a nearer or earlier buy may be among them. */
  const { truncated } = history;
  /** The period every figure on this card covers, so none reads as a lifetime total it is not. */
  const checked = `Checked from 30 days before the post to ${periodEnd}${truncated ? ' · some trades did not load' : ''}`;
  const { lastBuyBefore, lastReceiveBefore, firstBuyAfter } = summary;
  const title = lastBuyBefore ? 'Bought before the post' : lastReceiveBefore ? 'Received before the post' : truncated ? 'No buy found before the post' : 'No buy in the 30 days before the post';
  const detail = lastBuyBefore
    ? `${truncated ? 'A buy' : 'Last buy'} ${formatDuration(lastBuyBefore.at, postedAt)} before it${lastBuyBefore.signedByOther ? ', in a trade another wallet signed' : ''}`
    : lastReceiveBefore
      ? `${truncated ? 'A transfer' : 'Last transfer'} from another address ${formatDuration(lastReceiveBefore.at, postedAt)} before it`
      : firstBuyAfter
        ? `${truncated ? 'Earliest buy found' : 'First buy'} ${formatDuration(postedAt, firstBuyAfter.at)} after it`
        : null;
  const transfersText = transfersLine(summary);
  const soldPct = summary.bought.amount > 0 ? Math.min(100, (summary.sold.amount / summary.bought.amount) * 100) : null;
  const rank = rankFigure(position, money);
  return (
    <>
      <Section icon="wallet" title={title} pill={<AddressPill address={position.address} />} index={index}>
        {detail && <SectionLine icon="history">{detail}</SectionLine>}
        {transfersText && <SectionLine icon="swap">{transfersText}</SectionLine>}
        {summary.signedByOther > 0 && (
          <SectionLine icon="robot">
            {summary.signedByOther} {summary.signedByOther === 1 ? 'trade was' : 'trades were'} signed by another wallet, as a trading bot does
          </SectionLine>
        )}
        {creator}
        <SectionLine icon="clock" tone="faint">
          {checked}
        </SectionLine>
      </Section>
      <Section icon="coins" title="Position" pill={soldPct !== null && <Pill>Sold {Math.round(soldPct)}% of bought</Pill>} index={index + 1}>
        <Figures
          large
          figures={[
            ...(rank ? [rank] : []),
            { label: 'Bought', icon: 'arrowDownLeft', value: formatAmount(summary.bought.amount), tone: summary.bought.count ? 't-up' : undefined, sub: totalsLine(summary.bought, 'buy', money) },
            { label: 'Sold', icon: 'arrowUpRight', value: formatAmount(summary.sold.amount), tone: summary.sold.count ? 't-down' : undefined, sub: totalsLine(summary.sold, 'sell', money) },
            ...(holding ? [{ label: 'Holds now', icon: 'coins' as const, value: holdingAmount(holding), sub: holding.amount > 0 ? (holdingValue(holding, money) ?? 'No price') : `No $${symbol} left` }] : []),
          ]}
        />
      </Section>
      <Section
        icon="list"
        title="Trades and transfers · UTC"
        pill={summary.signedByOther > 0 && <Pill icon="robot">Signed by another wallet</Pill>}
        index={index + 2}
      >
        <TradeList trades={trades} transfers={transfers} postedAt={postedAt} money={money} />
      </Section>
    </>
  );
}

/** Loads the trades once the Poster tab is open, since each wallet costs CoinGecko calls. With several wallets, equal buttons pick
one. */
function PosterTrades({ check, wallets, activity, money }: { check: TokenCheck; wallets: LinkedWallet[]; activity: Lookup<TokenActivity>; money: Money }) {
  const [lookup, retry] = usePostTrades(check);
  const [selected, setSelected] = useState(wallets[0]!.address);
  if (lookup.status === 'loading') return <EmptyState icon="list" title={`Loading the trades of @${check.handle}’s wallets…`} loading />;
  if (lookup.status === 'failed')
    return (
      <EmptyState icon="alert" title="Trades are not available right now" onRetry={retry}>
        The author’s trades did not load.
      </EmptyState>
    );
  const traders = activity.status === 'ready' ? activity.value.traders : null;
  const positions = authorPositions(wallets, traders, check.topHolders, check.token.creator);
  const histories = new Map(lookup.value.wallets.map((h) => [h.address, h]));
  const current = positions.find((p) => p.address === selected) ?? positions[0]!;
  const several = positions.length > 1;
  const card = <WalletCard key={current.address} position={current} history={histories.get(current.address)} check={check} periodOpen={lookup.value.to === null} money={money} index={several ? 1 : 0} onRetry={retry} />;
  return (
    <section class="xg-poster" aria-label={`Trades by @${check.handle}’s own wallets`}>
      {several ? (
        <Tabs items={positions.map((p) => ({ key: p.address, label: formatShortAddress(p.address), icon: 'wallet' }))} selected={current.address} onSelect={setSelected} look="chip" label={`@${check.handle}’s wallets`}>
          {card}
        </Tabs>
      ) : (
        card
      )}
    </section>
  );
}

/** The post author's own Solana wallets (ones they linked themselves), their rank among the token's top traders and holders,
and their trades of this token around the post: whether they bought before posting, and each buy and sell. */
export function PosterPane({ check, activity, linkedWallets, onRetryWallets, money }: { check: TokenCheck; activity: Lookup<TokenActivity>; linkedWallets: Lookup<LinkedWallets>; onRetryWallets: () => void; money: Money }) {
  const { handle } = check;
  if (linkedWallets.status === 'loading') return <EmptyState icon="wallet" title={`Looking up the wallets @${handle} linked…`} loading />;
  if (linkedWallets.status === 'failed') return <EmptyState icon="alert" title="The wallet lookup did not answer" onRetry={onRetryWallets} />;
  if (linkedWallets.value.lookupEnabled === false)
    return (
      <EmptyState icon="wallet" title="Wallet lookup is off on this server">
        This XGlance API has no wallet-lookup service set up, so the author’s own wallets and trades are not shown. Every other tab works.
      </EmptyState>
    );
  const wallets = authorWallets(linkedWallets.value);
  if (!wallets.length)
    return (
      <EmptyState icon={linkedWallets.value.complete ? 'wallet' : 'question'} title={`No Solana wallet linked by @${handle}`}>
        {linkedWallets.value.complete ? `@${handle} has not linked a Solana wallet themselves, so their trades cannot be checked.` : 'The wallet lookup was incomplete, so a wallet may be missing.'}
      </EmptyState>
    );
  return <PosterTrades key={wallets.map((w) => w.address).join()} check={check} wallets={wallets} activity={activity} money={money} />;
}
