/** GeckoTerminal (onchain) endpoints of the CoinGecko API, typed to the fields XGlance reads. The last argument of each `cg.get`
call is how long its answer is cached, in seconds. */
import type { HolderPoint } from '@xglance/shared/api';

import { DAY_S, HOUR_S, MINUTE_S, nowSeconds, parseUnixSeconds } from '../time.ts';
import type { CoinGecko } from './client.ts';
import { parseNumber } from './parse.ts';

interface ResourceRef {
  data: { id: string } | null;
}

interface Resource<A, R = Record<string, ResourceRef>> {
  id: string;
  type: string;
  attributes: A;
  relationships?: R;
}

interface PoolAttributes {
  address: string;
  name: string;
  reserve_in_usd: string | null;
  base_token_liquidity_usd?: string | null;
  quote_token_liquidity_usd?: string | null;
  pool_created_at: string | null;
  /** Only in the pool endpoints, not in a token's top pools: a percentage as a string, updated daily, or null when not known. */
  locked_liquidity_percentage?: string | null;
  /** Only in the pool endpoints, and only for a pool on a launchpad's bonding curve. */
  launchpad_details?: { graduation_percentage: number | null; completed: boolean } | null;
  /** Trading per window (`m5` to `h24`): trades, and unique wallets within this pool only, as CoinGecko counts them. */
  transactions?: Record<string, { buys?: unknown; sells?: unknown; buyers?: unknown; sellers?: unknown } | undefined> | null;
  /** Only in the pool endpoints asked with include_volume_breakdown: USD bought and sold per window, as strings. */
  buy_volume_usd?: Record<string, string | null | undefined> | null;
  sell_volume_usd?: Record<string, string | null | undefined> | null;
}

export type PoolResource = Resource<PoolAttributes, { base_token?: ResourceRef; quote_token?: ResourceRef; dex?: ResourceRef }>;

export interface PoolList {
  data: PoolResource[];
}

export interface TokenData {
  data: Resource<{
    address: string;
    name: string;
    symbol: string;
    image_url: string | null;
    coingecko_coin_id: string | null;
    price_usd: string | null;
    normalized_total_supply?: string | null;
    /** Only for a token from a launchpad: whether it has left the bonding curve, and when. */
    launchpad_details?: { completed: boolean; completed_at: string | null } | null;
  }>;
  included?: PoolResource[];
}

export interface TokenInfo {
  data: Resource<{
    coingecko_coin_id: string | null;
    gt_score?: number | null;
    image_url: string | null;
    mint_authority: string | null;
    freeze_authority: string | null;
    /** Documented as a boolean or a string such as "yes", "no" or "unknown". */
    is_honeypot?: boolean | string | null;
    developer_holding_percentage: string | null;
    /** The wallet that created the token. */
    developer_address?: string | null;
    holders?: {
      count: number | null;
      distribution_percentage: { top_10?: string; '11_20'?: string; '21_40'?: string; rest?: string } | null;
      last_updated?: string | null;
    } | null;
  }>;
}

interface TopHolderList {
  data: { attributes: { holders: Array<{ address: string; label: string | null; amount: string | null; percentage: string | null }> } };
}

interface TopTraderList {
  data: {
    attributes: {
      traders: Array<{
        address: string;
        realized_pnl_usd: string | null;
        unrealized_pnl_usd: string | null;
        total_buy_count: number | null;
        total_sell_count: number | null;
        total_buy_token_amount: string | null;
        total_sell_token_amount: string | null;
      }>;
    };
  };
}

interface HoldersChart {
  data: { attributes: { token_holders_list: Array<[string, number]> } };
}

interface TradeList {
  data: Array<{
    attributes: {
      block_timestamp: string;
      from_token_address: string;
      to_token_address: string;
      price_from_in_usd: string | null;
      price_to_in_usd: string | null;
    };
  }>;
}

/** Trades of a token across its pools; `kind` is the side the trade took of the token. */
interface LargeTradeList {
  data: Array<{ attributes: { tx_hash: string; kind: 'buy' | 'sell'; volume_in_usd: string | null } }>;
  meta?: { next_cursor?: string | null };
}

/** One trade of a wallet: a swap the wallet signed itself. Token amounts are in whole tokens. */
export interface WalletTradeAttributes {
  tx_hash: string;
  block_timestamp: string;
  from_token_address: string;
  to_token_address: string;
  from_token_amount: string | null;
  to_token_amount: string | null;
  volume_in_usd: string | null;
}

/** One movement of a token in or out of a wallet, whoever signed it: a swap shows as a transfer from or to the pool. The amount is
in whole tokens. */
export interface WalletTransferAttributes {
  tx_hash: string;
  direction: 'in' | 'out';
  amount: string | null;
  block_timestamp: string;
  from_address: string;
  to_address: string;
}

/** One page of a wallet's trades or transfers; `meta.next_cursor` is set when more exist. */
export interface WalletPage<A> {
  data: Array<{ id: string; attributes: A }>;
  meta?: { next_cursor?: string | null };
}

interface WalletBalances {
  data: { attributes: { total_holdings: number; balances: Array<{ address: string; balance: string | null; value_usd: string | null }> } };
}

interface OhlcvList {
  /** [time, open, high, low, close, volume] */
  data: { attributes: { ohlcv_list: Array<[number, number, number, number, number, number]> } };
}

interface PoolSearch {
  data: PoolResource[];
  included?: Array<Resource<{ symbol: string }>>;
}

interface TokenPriceList {
  /** USD prices keyed by token address; addresses CoinGecko does not know are left out. */
  data: { attributes: { token_prices: Record<string, string | null> } };
}

/** A trade's time and the USD price of the token asked about. */
export interface TokenTrade {
  at: number;
  usd: number;
}

/** A price candle: when it opens, and its opening, highest and closing prices in USD. */
interface Candle {
  start: number;
  open: number;
  high: number;
  close: number;
}

const SOLANA = '/onchain/networks/solana';

/** A token's price and supply with its top pools; include_composition adds what each side of a pool holds, which the
real-liquidity check needs. */
export const tokenData = (cg: CoinGecko, mint: string) => cg.get<TokenData>(`${SOLANA}/tokens/${mint}?include=top_pools&include_composition=true`, MINUTE_S / 2);

/** A token's safety flags, score, holder count and spread, and the listed coin CoinGecko links it to. */
export const tokenInfo = (cg: CoinGecko, mint: string) => cg.get<TokenInfo>(`${SOLANA}/tokens/${mint}/info`, HOUR_S);

/** Several pools in one call, with their buy and sell volume; addresses it does not know are left out. The one place a pool's
locked liquidity, a launch curve's progress and the volumes are reported. Locks change daily, curve progress and volumes by the
minute. */
export const poolsByAddress = (cg: CoinGecko, addresses: string[]) => cg.get<PoolList>(`${SOLANA}/pools/multi/${addresses.join(',')}?include_volume_breakdown=true`, MINUTE_S);

/** USD prices of up to 100 tokens in one call, each from the token's best pool; a token without one is left out. */
export async function tokenPrices(cg: CoinGecko, mints: string[]): Promise<Map<string, number>> {
  const res = await cg.get<TokenPriceList>(`/onchain/simple/networks/solana/token_price/${mints.join(',')}`, MINUTE_S);
  const prices = new Map<string, number>();
  for (const [mint, price] of Object.entries(res?.data.attributes.token_prices ?? {})) {
    const usd = parseNumber(price);
    if (usd !== null) prices.set(mint, usd);
  }
  return prices;
}

/** The 10 largest holders (beta); CoinGecko labels liquidity pools `LP`. */
export const topHolders = (cg: CoinGecko, mint: string) => cg.get<TopHolderList>(`${SOLANA}/tokens/${mint}/top_holders?holders=10`, 10 * MINUTE_S);

/** The 10 traders with the highest realised profit (beta); null for a token CoinGecko keeps no trader list for. */
export const topTraders = (cg: CoinGecko, mint: string) => cg.get<TopTraderList>(`${SOLANA}/tokens/${mint}/top_traders?traders=10`, 10 * MINUTE_S);

/** Holder count history (beta), oldest first: every snapshot for 7 days, daily for 30, weekly for `max`; buckets are
labelled at their start. */
export async function holdersChart(cg: CoinGecko, mint: string, days: '7' | '30' | 'max'): Promise<HolderPoint[]> {
  const res = await cg.get<HoldersChart>(`${SOLANA}/tokens/${mint}/holders_chart?days=${days}`, days === '7' ? 10 * MINUTE_S : HOUR_S);
  return (res?.data.attributes.token_holders_list ?? [])
    .map(([time, count]): HolderPoint => [Math.round(parseUnixSeconds(time) ?? NaN), count])
    .filter((point) => point.every(Number.isFinite))
    .sort((a, b) => a[0] - b[0]);
}

/** Trades of a token across all its pools in [from, to], at most `perPage`. CoinGecko answers newest first, though its docs do not
promise an order. A window that ended over 10 minutes ago is cached for a day. */
export async function tokenTrades(cg: CoinGecko, mint: string, from: number, to: number, perPage: number): Promise<TokenTrade[]> {
  const settled = to < nowSeconds() - 10 * MINUTE_S;
  const res = await cg.get<TradeList>(`${SOLANA}/tokens/${mint}/trades/range?from=${from}&to=${to}&per_page=${perPage}`, settled ? DAY_S : MINUTE_S / 2);
  return (res?.data ?? []).flatMap(({ attributes }) => {
    const price = attributes.to_token_address === mint ? attributes.price_to_in_usd : attributes.from_token_address === mint ? attributes.price_from_in_usd : null;
    const at = parseUnixSeconds(attributes.block_timestamp);
    const usd = parseNumber(price);
    return at !== null && usd !== null && usd > 0 ? [{ at, usd }] : [];
  });
}

/** Trades of a token across all its pools in [from, to] worth more than `minUsd`, at most 300; `meta.next_cursor` is set when
more exist. A window that ended over 10 minutes ago is cached for a day. */
export function largeTokenTrades(cg: CoinGecko, mint: string, from: number, to: number, minUsd: number) {
  const settled = to < nowSeconds() - 10 * MINUTE_S;
  return cg.get<LargeTradeList>(`${SOLANA}/tokens/${mint}/trades/range?from=${from}&to=${to}&per_page=300&trade_volume_in_usd_greater_than=${minUsd}`, settled ? DAY_S : MINUTE_S);
}

/** A time as CoinGecko's docs advise for wallet trades: an ISO string in UTC to the minute, such as 2026-12-12T09:05. */
const isoMinute = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 16);

/** One page of a wallet's trades or transfers of one token in [from, to], at most 300; CoinGecko refuses a window over 30 days,
and `meta.next_cursor` is set when more exist, to be passed back as `cursor` for the next page. Both times are counted in whole
minutes. A window that ended over an hour ago is cached for a day; until then it is asked again each minute, so a trade CoinGecko
records late still shows. */
function walletPage<A>(cg: CoinGecko, kind: 'trades' | 'transfers', wallet: string, mint: string, from: number, to: number, cursor: string | null) {
  const settled = to < nowSeconds() - HOUR_S;
  const page = cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`;
  return cg.get<WalletPage<A>>(`${SOLANA}/wallets/${encodeURIComponent(wallet)}/${kind}?token=${mint}&from=${isoMinute(from)}&to=${isoMinute(to)}&per_page=300${page}`, settled ? DAY_S : MINUTE_S);
}

/** A page of the swaps a wallet signed itself; a swap another wallet signed for it, as a trading bot does, is not among them. */
export const walletTrades = (cg: CoinGecko, wallet: string, mint: string, from: number, to: number, cursor: string | null) =>
  walletPage<WalletTradeAttributes>(cg, 'trades', wallet, mint, from, to, cursor);

/** A page of every movement of the token in or out of a wallet, the wallet's own swaps included. */
export const walletTransfers = (cg: CoinGecko, wallet: string, mint: string, from: number, to: number, cursor: string | null) =>
  walletPage<WalletTransferAttributes>(cg, 'transfers', wallet, mint, from, to, cursor);

/** A wallet's Solana holdings, at most 100, most valuable first; tokens without a price come last. CoinGecko takes no token
filter, so a holding past the 100th is not in the answer; `total_holdings` says whether the list is whole. */
export const walletBalances = (cg: CoinGecko, wallet: string) => cg.get<WalletBalances>(`/onchain/wallets/${encodeURIComponent(wallet)}/balances?networks=solana&per_page=100`, MINUTE_S);

/** Candles of one pool priced for the given token, oldest first. A candle without positive prices is left out: the chart draws
prices on a log scale. */
export async function poolCandles(cg: CoinGecko, pool: string, mint: string, timeframe: 'minute' | 'hour' | 'day', aggregate: number, limit: number): Promise<Candle[]> {
  const res = await cg.get<OhlcvList>(`${SOLANA}/pools/${encodeURIComponent(pool)}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}&token=${mint}&currency=usd`, MINUTE_S);
  return (res?.data.attributes.ohlcv_list ?? [])
    .map(([start, open, high, , close]) => ({ start, open, high, close }))
    .filter(({ open, high, close }) => open > 0 && high > 0 && close > 0)
    .sort((a, b) => a.start - b.start);
}

/** Solana pools whose tokens match a text, at most 20. */
export const searchPools = (cg: CoinGecko, query: string) => cg.get<PoolSearch>(`/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`, 10 * MINUTE_S);

/** The mint inside a GeckoTerminal id such as `solana_<mint>`. */
export const mintFromId = (id: string | undefined | null) => (id?.startsWith('solana_') ? id.slice(7) : null);
