import { MAX_WALLETS_PER_REQUEST, type LinkedWallet, type LinkedWallets, type TopHolder, type TopTrader, type WalletTrade, type WalletTransfer } from '@xglance/shared/api';

import { isPool } from './holders';

export interface AuthorPosition {
  address: string;
  /** Rank among the 10 traders with the highest realised profit, with its profit and trade counts; null when not among them. */
  trader: (TopTrader & { rank: number }) | null;
  /** Rank among the 10 largest holders; null when not among them. Pools keep their place in the ranking but never match. */
  holder: (TopHolder & { rank: number }) | null;
  /** True when CoinGecko names this wallet as the token's creator. */
  creator: boolean;
}

/** Where each of the author's own Solana wallets stands among the token's top traders and holders, and whether it created the
token, matched by exact address. */
export function authorPositions(wallets: LinkedWallet[], traders: TopTrader[] | null, holders: TopHolder[] | null, creator: string | null | undefined): AuthorPosition[] {
  return wallets
    .filter((w) => w.chain === 'solana')
    .map((w) => {
      const traderIndex = traders?.findIndex((t) => t.address === w.address) ?? -1;
      const holderIndex = holders?.findIndex((h) => h.address === w.address && !isPool(h)) ?? -1;
      return {
        address: w.address,
        trader: traderIndex >= 0 ? { ...traders![traderIndex]!, rank: traderIndex + 1 } : null,
        holder: holderIndex >= 0 ? { ...holders![holderIndex]!, rank: holderIndex + 1 } : null,
        creator: w.address === creator,
      };
    });
}

/** The Solana wallets a post's author linked themselves whose trades the Poster tab checks: the first MAX_WALLETS_PER_REQUEST. */
export const authorWallets = (linked: LinkedWallets) => linked.wallets.filter((w) => w.chain === 'solana').slice(0, MAX_WALLETS_PER_REQUEST);

export interface TradeTotals {
  count: number;
  /** In whole tokens. */
  amount: number;
  /** Null when a trade has no price, since a sum without it would read too low. */
  usd: number | null;
}

interface AuthorTradeSummary {
  /** The latest buy before the post, and the earliest at or after it. */
  lastBuyBefore: WalletTrade | null;
  firstBuyAfter: WalletTrade | null;
  /** The latest transfer in before the post. */
  lastReceiveBefore: WalletTransfer | null;
  bought: TradeTotals;
  sold: TradeTotals;
  /** Transfers in and out; CoinGecko prices none, so their `usd` is null. */
  received: TradeTotals;
  sent: TradeTotals;
  /** How many of the trades another wallet signed for this one, as a trading bot does. */
  signedByOther: number;
}

function totals(moves: Array<{ amount: number; usd?: number | null }>): TradeTotals {
  const priced = moves.every((m) => m.usd != null);
  return { count: moves.length, amount: moves.reduce((sum, m) => sum + m.amount, 0), usd: priced ? moves.reduce((sum, m) => sum + m.usd!, 0) : null };
}

/** What one wallet's trades and transfers, each oldest first, say about the post: its last buy before the post, its first buy
after, its last transfer in before it, and what it bought, sold, received and sent. */
export function summarizeAuthorTrades(trades: WalletTrade[], transfers: WalletTransfer[], postedAt: number): AuthorTradeSummary {
  const buys = trades.filter((t) => t.side === 'buy');
  const receives = transfers.filter((t) => t.direction === 'in');
  return {
    lastBuyBefore: buys.findLast((t) => t.at < postedAt) ?? null,
    firstBuyAfter: buys.find((t) => t.at >= postedAt) ?? null,
    lastReceiveBefore: receives.findLast((t) => t.at < postedAt) ?? null,
    bought: totals(buys),
    sold: totals(trades.filter((t) => t.side === 'sell')),
    received: totals(receives),
    sent: totals(transfers.filter((t) => t.direction === 'out')),
    signedByOther: trades.filter((t) => t.signedByOther).length,
  };
}
