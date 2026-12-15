import type { ListedCoin, Origin } from '@xglance/shared/api';

import type { CoinGecko } from '../coingecko/client.ts';
import { listedCoin, listedCoinsForTicker } from '../coingecko/coins.ts';
import { mintFromId, searchPools } from '../coingecko/onchain.ts';
import { parseUnixSeconds } from '../time.ts';

/** How many listed coins sharing the token's ticker or name are checked for a Solana address. */
const LISTED_CANDIDATES = 3;

interface TickerMint {
  mint: string;
  firstPoolAt: number;
}

/** What decides a token's origin: its address, names, the coin CoinGecko links to it, and when its first known pool opened. */
interface Token {
  mint: string;
  symbol: string;
  name: string;
  coingeckoId: string | null;
  firstPoolAt: number | null;
}

/** Solana mints whose symbol equals the ticker, each with its first pool's opening time; the search covers at most 20 pools. */
async function sameTickerMints(cg: CoinGecko, ticker: string): Promise<TickerMint[]> {
  const res = await searchPools(cg, ticker);
  const symbols = new Map((res?.included ?? []).map((token) => [token.id, token.attributes.symbol.toLowerCase()]));
  const firstPools = new Map<string, number>();
  for (const pool of res?.data ?? []) {
    const baseId = pool.relationships?.base_token?.data?.id;
    const mint = mintFromId(baseId);
    const createdAt = parseUnixSeconds(pool.attributes.pool_created_at);
    if (!mint || !baseId || createdAt === null || symbols.get(baseId) !== ticker.toLowerCase()) continue;
    firstPools.set(mint, Math.min(firstPools.get(mint) ?? Infinity, createdAt));
  }
  return [...firstPools].map(([mint, firstPoolAt]) => ({ mint, firstPoolAt }));
}

/** How many tokens use the ticker, and this token's place among them by first pool, 1 for the oldest; null when its own first
pool is unknown. */
function creationRank(mints: TickerMint[], token: Token): { count: number; rank: number | null } {
  const others = mints.filter((m) => m.mint !== token.mint);
  const found = mints.find((m) => m.mint === token.mint)?.firstPoolAt;
  const firstPoolAt = Math.min(found ?? Infinity, token.firstPoolAt ?? Infinity);
  return { count: others.length + 1, rank: firstPoolAt === Infinity ? null : others.filter((m) => m.firstPoolAt < firstPoolAt).length + 1 };
}

/** The coin CoinGecko links to the token, or the listed coins sharing its ticker or name when it links none or that coin's page
is gone. */
async function listedCoins(cg: CoinGecko, token: Token): Promise<{ own: ListedCoin | null; peers: ListedCoin[] }> {
  const own = token.coingeckoId ? await listedCoin(cg, token.coingeckoId) : null;
  return { own, peers: own ? [] : await listedCoinsForTicker(cg, token.symbol, token.name, LISTED_CANDIDATES) };
}

/** Classifies a token against the coin CoinGecko lists under its ticker or name. */
export async function tokenOrigin(cg: CoinGecko, token: Token): Promise<Origin> {
  const [{ own, peers }, mints] = await Promise.all([listedCoins(cg, token), sameTickerMints(cg, token.symbol)]);
  const { count, rank } = creationRank(mints, token);
  const base = { sameTickerCount: count, creationRank: rank };
  const listed = own ?? peers.find((coin) => coin.solanaMint === token.mint);
  if (listed) return { verdict: 'original', listed, ...base };
  const elsewhereOnSolana = peers.find((coin) => coin.solanaMint);
  if (elsewhereOnSolana) return { verdict: 'copy', listed: elsewhereOnSolana, ...base };
  if (peers[0]) return { verdict: 'lookalike', listed: peers[0], ...base };
  return { verdict: 'unlisted', listed: null, ...base };
}
