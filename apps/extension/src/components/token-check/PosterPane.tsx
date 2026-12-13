import type { LinkedWallet, LinkedWallets, TokenActivity, TokenCheck, WalletTrade, WalletTradeHistory } from '@xglance/shared/api';
import { formatAmount, formatDuration, formatMoney, formatShare, formatShortAddress, formatSignedMoney, formatUtcTime, type Money } from '@xglance/shared/format';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

import { Icon, type IconName } from '@/components/Icon';
import { Tabs } from '@/components/Tabs';
import { authorPositions, authorWallets, summarizeAuthorTrades, type AuthorPosition, type TradeTotals } from '@/lib/author';

import { CopyAddress } from './CopyAddress';
import { usePostTrades, type Lookup } from './useLookup';

/** A trade's value; under one unit of the currency it reads <$1, never $0. */
const tradeValue = (usd: number | null, money: Money) => (usd !== null && usd > 0 && usd * money.rate < 1 ? `<${formatMoney(1 / money.rate, money)}` : formatMoney(usd, money));

/** "$122 · 3 buys", without the value when a trade has no price; "No buys" when there are none. */
function totalsLine(totals: TradeTotals, side: 'buy' | 'sell', money: Money): string {
  if (!totals.count) return `No ${side}s`;
  const count = `${totals.count} ${side}${totals.count === 1 ? '' : 's'}`;
  return totals.usd === null ? count : `${tradeValue(totals.usd, money)} · ${count}`;
}

/** A Poster tab with nothing to list: one container with an icon, a title and the reason; while loading, two placeholders pulse
below. */
function PosterState({ icon, title, loading = false, children }: { icon: IconName; title: string; loading?: boolean; children?: ComponentChildren }) {
  return (
    <div class={`xg-poster-state ${loading ? 'loading' : ''}`} role="status" aria-busy={loading}>
      <div class="xg-box lead">
        <span class="xg-poster-badge">
          <Icon name={icon} size={20} />
        </span>
        <b>{title}</b>
        {children && <p>{children}</p>}
      </div>
      {loading && (
        <>
          <div class="xg-box ghost" />
          <div class="xg-box ghost" />
        </>
      )}
    </div>
  );
}

/** The wallet's rank among the token's top 10 holders and traders, for a wallet that has one: its share of the supply as a holder,
else its trader rank. */
function RankFigure({ position, money }: { position: AuthorPosition; money: Money }) {
  const { holder, trader } = position;
  return (
    <div>
      <small>
        <Icon name="trophy" size={12} />
        Rank
      </small>
      {holder ? (
        <>
          <b>{formatShare(holder.pct)}</b>
          <span>
            #{holder.rank} holder{trader ? ` · #${trader.rank} top trader` : ''}
          </span>
        </>
      ) : (
        trader && (
          <>
            <b>#{trader.rank}</b>
            <span>
              Top trader · {formatSignedMoney(trader.realizedUsd, money)} realised
            </span>
          </>
        )
      )}
    </div>
  );
}

/** The wallet's rank as a label and a value, for a wallet with no trades in the period: its holder rank and share of the supply,
else its rank among the top traders. */
function rankRow({ holder, trader }: AuthorPosition): [string, string] | null {
  if (holder) return ['Holder rank', `#${holder.rank} · ${formatShare(holder.pct)}`];
  return trader ? ['Trader rank', `#${trader.rank}`] : null;
}

/** The wallet's trades oldest first, with the post marked where it falls among them; a long list scrolls inside its box. */
function TradeList({ trades, postedAt, money }: { trades: WalletTrade[]; postedAt: number; money: Money }) {
  const postIndex = trades.findIndex((t) => t.at >= postedAt);
  const rows = trades.map((trade, i) => (
    <div key={i}>
      <span class={trade.side === 'buy' ? 't-up' : 't-down'}>
        {trade.side === 'buy' ? 'Buy' : 'Sell'} {formatAmount(trade.amount)}
      </span>
      <span>{formatUtcTime(trade.at)}</span>
      <b>{tradeValue(trade.usd, money)}</b>
    </div>
  ));
  rows.splice(postIndex < 0 ? rows.length : postIndex, 0, (
    <div key="post" class="post">
      <span>The post</span>
      <span>{formatUtcTime(postedAt)}</span>
      <b />
    </div>
  ));
  return (
    <div class="xg-poster-trades" tabIndex={0} role="region" aria-label="Trades of this wallet">
      {rows}
    </div>
  );
}

/** The top of a wallet's card: a badge, then the wallet, the verdict and the lines under it. */
function CardHead({ icon, position, title, children }: { icon: IconName; position: AuthorPosition; title: string; children?: ComponentChildren }) {
  return (
    <div class="xg-poster-head">
      <span class="xg-poster-badge">
        <Icon name={icon} size={20} />
      </span>
      <div class="xg-poster-text">
        <small>
          <CopyAddress address={position.address} label="wallet address" />
        </small>
        <b>{title}</b>
        {children}
      </div>
    </div>
  );
}

/** One wallet in one container: what its trades say about the post, then its rank (when it has one) and what it bought and sold
side by side, then each trade. A wallet with no trades in the period gets a small table instead: the wallet, each half of the
period with none, and its rank. `periodOpen` is true while the period still runs to now, before it reaches 30 days after the post. */
function WalletCard({ position, history, check, periodOpen, money }: { position: AuthorPosition; history: WalletTradeHistory | undefined; check: TokenCheck; periodOpen: boolean; money: Money }) {
  const periodEnd = periodOpen ? 'now' : '30 days after it';
  const trades = history?.trades;
  if (!trades)
    return (
      <div class="xg-box xg-poster-card">
        <CardHead icon="alert" position={position} title="Trades did not load">
          <span>Open this token check again in a few minutes.</span>
        </CardHead>
      </div>
    );
  const symbol = check.token.symbol;
  if (!trades.length) {
    const rank = rankRow(position);
    return (
      <div class="xg-box xg-poster-empty">
        <b>No trades of ${symbol}</b>
        <div class="xg-poster-halves">
          <div>
            <Icon name="wallet" size={15} />
            <span>Wallet</span>
            <CopyAddress address={position.address} label="wallet address" />
          </div>
          <div>
            <Icon name="history" size={15} />
            <span>30 days before the post</span>
            <b>None</b>
          </div>
          <div>
            <Icon name="clock" size={15} />
            <span>{periodOpen ? 'Since the post' : '30 days after the post'}</span>
            <b>None</b>
          </div>
          {rank && (
            <div>
              <Icon name="trophy" size={15} />
              <span>{rank[0]}</span>
              <b>{rank[1]}</b>
            </div>
          )}
        </div>
      </div>
    );
  }
  const { postedAt } = check;
  const summary = summarizeAuthorTrades(trades, postedAt);
  /** With part of the trades missing, a nearer or earlier buy may be among them. */
  const { truncated } = history;
  /** The period every figure on this card covers, so none reads as a lifetime total it is not. */
  const checked = `Checked from 30 days before the post to ${periodEnd}${truncated ? ' · some trades did not load' : ''}`;
  const title = summary.lastBuyBefore ? 'Bought before the post' : truncated ? 'No buy found before the post' : 'No buy in the 30 days before the post';
  const detail = summary.lastBuyBefore
    ? `${truncated ? 'A buy' : 'Last buy'} ${formatDuration(summary.lastBuyBefore.at, postedAt)} before it`
    : summary.firstBuyAfter
      ? `${truncated ? 'Earliest buy found' : 'First buy'} ${formatDuration(postedAt, summary.firstBuyAfter.at)} after it`
      : null;
  const soldPct = summary.bought.amount > 0 ? Math.min(100, (summary.sold.amount / summary.bought.amount) * 100) : null;
  const ranked = position.holder !== null || position.trader !== null;
  return (
    <div class="xg-box xg-poster-card">
      <CardHead icon="wallet" position={position} title={title}>
        {detail && <span>{detail}</span>}
        <small class="checked">{checked}</small>
      </CardHead>
      <div class={`xg-poster-figures ${ranked ? 'ranked' : ''}`}>
        {ranked && <RankFigure position={position} money={money} />}
        <div>
          <small>
            <Icon name="arrowDownLeft" size={12} />
            Bought
          </small>
          <b class={summary.bought.count ? 't-up' : ''}>{formatAmount(summary.bought.amount)}</b>
          <span>{totalsLine(summary.bought, 'buy', money)}</span>
        </div>
        <div>
          <small>
            <Icon name="arrowUpRight" size={12} />
            Sold
          </small>
          <b class={summary.sold.count ? 't-down' : ''}>{formatAmount(summary.sold.amount)}</b>
          <span>{totalsLine(summary.sold, 'sell', money)}</span>
          {soldPct !== null && (
            <div class="xg-poster-ratio" role="img" aria-label={`${Math.round(soldPct)}% of the bought tokens sold`} title={`${Math.round(soldPct)}% of the bought tokens sold`}>
              <i style={{ inlineSize: `${soldPct}%` }} />
            </div>
          )}
        </div>
      </div>
      <div class="xg-poster-list">
        <small>
          <Icon name="list" size={12} />
          Trades · UTC
        </small>
        <TradeList trades={trades} postedAt={postedAt} money={money} />
      </div>
    </div>
  );
}

/** Loads the trades once the Poster tab is open, since each wallet costs CoinGecko calls. With several wallets, chips pick one. */
function PosterTrades({ check, wallets, activity, money }: { check: TokenCheck; wallets: LinkedWallet[]; activity: Lookup<TokenActivity>; money: Money }) {
  const lookup = usePostTrades({ postId: check.postId, handle: check.handle, mint: check.token.mint });
  const [selected, setSelected] = useState(wallets[0]!.address);
  if (lookup.status === 'loading') return <PosterState icon="list" title={`Loading the trades of @${check.handle}’s wallets…`} loading />;
  if (lookup.status === 'failed')
    return (
      <PosterState icon="alert" title="Trades are not available right now">
        The author’s trades did not load. Open this token check again in a few minutes.
      </PosterState>
    );
  const traders = activity.status === 'ready' ? activity.value.traders : null;
  const positions = authorPositions(wallets, traders, check.topHolders);
  const histories = new Map(lookup.value.wallets.map((h) => [h.address, h]));
  const current = positions.find((p) => p.address === selected) ?? positions[0]!;
  const card = <WalletCard key={current.address} position={current} history={histories.get(current.address)} check={check} periodOpen={lookup.value.to === null} money={money} />;
  return (
    <section class="xg-poster" aria-label={`Trades by @${check.handle}’s own wallets`}>
      {positions.length > 1 ? (
        <Tabs items={positions.map((p) => ({ key: p.address, label: formatShortAddress(p.address) }))} selected={current.address} onSelect={setSelected} look="chip" label={`@${check.handle}’s wallets`}>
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
export function PosterPane({ check, activity, linkedWallets, money }: { check: TokenCheck; activity: Lookup<TokenActivity>; linkedWallets: Lookup<LinkedWallets>; money: Money }) {
  const { handle } = check;
  if (linkedWallets.status === 'loading') return <PosterState icon="wallet" title={`Looking up the wallets @${handle} linked…`} loading />;
  if (linkedWallets.status === 'failed')
    return (
      <PosterState icon="alert" title="The wallet lookup did not answer">
        Open this token check again in a few minutes.
      </PosterState>
    );
  if (linkedWallets.value.lookupEnabled === false)
    return (
      <PosterState icon="wallet" title="Wallet lookup is off on this server">
        This XGlance API has no wallet-lookup service set up, so the author’s own wallets and trades are not shown. Every other tab works.
      </PosterState>
    );
  const wallets = authorWallets(linkedWallets.value);
  if (!wallets.length)
    return (
      <PosterState icon={linkedWallets.value.complete ? 'wallet' : 'question'} title={`No Solana wallet linked by @${handle}`}>
        {linkedWallets.value.complete ? `@${handle} has not linked a Solana wallet themselves, so their trades cannot be checked.` : 'The wallet lookup was incomplete, so a wallet may be missing.'}
      </PosterState>
    );
  return <PosterTrades key={wallets.map((w) => w.address).join()} check={check} wallets={wallets} activity={activity} money={money} />;
}
