import { MAX_WALLETS_PER_REQUEST, type LinkedWallet, type LinkedWallets, type TopHolder, type TopTrader, type WalletTrade } from '@xglance/shared/api';

import { isPool } from './holders';

export interface AuthorPosition {
  address: string;
  /** Rank among the 10 traders with the highest realised profit, with its profit and trade counts; null when not among them. */
  trader: (TopTrader & { rank: number }) | null;
  /** Rank among the 10 largest holders; null when not among them. Pools keep their place in the ranking but never match. */
  holder: (TopHolder & { rank: number }) | null;
}

/** Where each of the author's own Solana wallets stands among the token's top traders and holders, matched by exact address. */
export function authorPositions(wallets: LinkedWallet[], traders: TopTrader[] | null, holders: TopHolder[] | null): AuthorPosition[] {
  return wallets
    .filter((w) => w.chain === 'solana')
    .map((w) => {
      const traderIndex = traders?.findIndex((t) => t.address === w.address) ?? -1;
      const holderIndex = holders?.findIndex((h) => h.address === w.address && !isPool(h)) ?? -1;
      return {
        address: w.address,
        trader: traderIndex >= 0 ? { ...traders![traderIndex]!, rank: traderIndex + 1 } : null,
        holder: holderIndex >= 0 ? { ...holders![holderIndex]!, rank: holderIndex + 1 } : null,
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
  bought: TradeTotals;
  sold: TradeTotals;
}

function totals(trades: WalletTrade[]): TradeTotals {
  const priced = trades.every((t) => t.usd !== null);
  return { count: trades.length, amount: trades.reduce((sum, t) => sum + t.amount, 0), usd: priced ? trades.reduce((sum, t) => sum + t.usd!, 0) : null };
}

/** What one wallet's trades, oldest first, say about the post: its last buy before the post, its first buy after, and what it
bought and sold. */
export function summarizeAuthorTrades(trades: WalletTrade[], postedAt: number): AuthorTradeSummary {
  const buys = trades.filter((t) => t.side === 'buy');
  return {
    lastBuyBefore: buys.findLast((t) => t.at < postedAt) ?? null,
    firstBuyAfter: buys.find((t) => t.at >= postedAt) ?? null,
    bought: totals(buys),
    sold: totals(trades.filter((t) => t.side === 'sell')),
  };
}
