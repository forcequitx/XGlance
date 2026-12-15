/** CoinGecko's listed coins: reviewed entries, unlike onchain token info, which anyone can publish. */
import type { ListedCoin } from '@xglance/shared/api';

import { htmlToText } from '../html-text.ts';
import { DAY_S, HOUR_S } from '../time.ts';
import type { CoinGecko } from './client.ts';

interface SearchResult {
  coins: Array<{ id: string; name: string; symbol: string; market_cap_rank: number | null }>;
}

interface CoinDetail {
  name: string;
  symbol: string;
  platforms?: Record<string, string>;
  image?: { small?: string; thumb?: string };
  /** HTML, such as a link to a post about a hack. */
  public_notice?: string | null;
}

/** CoinGecko's notice as plain text; null when empty. A link keeps its address after its words, since a notice often points to a
post about the event: "this post (https://x.com/…)". */
const noticeText = (html: string) => htmlToText(html.replace(/<a\b[^>]*\bhref="(https:[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')).trim() || null;

/** Leaves out every part of a coin XGlance does not read, which keeps the answer small. */
const COIN_FIELDS = 'localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false';

/** A listed coin by its CoinGecko id; null when CoinGecko has no page for it. */
export async function listedCoin(cg: CoinGecko, id: string): Promise<ListedCoin | null> {
  const coin = await cg.get<CoinDetail>(`/coins/${encodeURIComponent(id)}?${COIN_FIELDS}`, DAY_S);
  if (!coin) return null;
  return {
    name: coin.name,
    symbol: coin.symbol.toUpperCase(),
    solanaMint: coin.platforms?.solana || null,
    image: coin.image?.small ?? coin.image?.thumb ?? null,
    notice: coin.public_notice ? noticeText(coin.public_notice) : null,
  };
}

/** Listed coins found by searching for the ticker whose symbol equals it, or whose name equals it or the token's own name, most
valuable first, at most `limit`. Matching names catches tokens that borrow a coin's name. */
export async function listedCoinsForTicker(cg: CoinGecko, ticker: string, tokenName: string, limit: number): Promise<ListedCoin[]> {
  const res = await cg.get<SearchResult>(`/search?query=${encodeURIComponent(ticker)}`, HOUR_S);
  const names = [ticker.toLowerCase(), tokenName.toLowerCase()];
  const exact = (res?.coins ?? [])
    .filter((coin) => coin.symbol.toLowerCase() === ticker.toLowerCase() || names.includes(coin.name.toLowerCase()))
    .sort((a, b) => (a.market_cap_rank ?? Infinity) - (b.market_cap_rank ?? Infinity))
    .slice(0, limit);
  const coins = await Promise.all(exact.map((coin) => listedCoin(cg, coin.id)));
  return coins.filter((coin) => coin !== null);
}
