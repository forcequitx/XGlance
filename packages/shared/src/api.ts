/** Contract between the XGlance API and its clients, the extension and the website. Times are unix seconds, money is USD. */

/** How a token relates to the coins CoinGecko lists under its ticker or name. original: it is that coin. copy: such a coin has
another Solana address. lookalike: such a coin has no Solana token. unlisted: no such coin is listed. */
export type Verdict = 'original' | 'copy' | 'lookalike' | 'unlisted';

export interface ListedCoin {
  name: string;
  symbol: string;
  solanaMint: string | null;
  image: string | null;
}

export interface Origin {
  verdict: Verdict;
  listed: ListedCoin | null;
  /** Distinct Solana tokens found with the same ticker; a lower bound, search returns at most 20 pools. */
  sameTickerCount: number;
  /** 1 is the oldest token with this ticker, by first pool creation; null when unknown. */
  creationRank: number | null;
}

/** Share of the supply held by the 10 largest holders, ranks 11–20, ranks 21–40 and everyone else, in percent. */
export interface HolderSpread {
  top10: number;
  ranks11to20: number;
  ranks21to40: number;
  rest: number;
}

export interface TokenFacts {
  mint: string;
  symbol: string;
  image: string | null;
  /** True while someone can still create more tokens; null when CoinGecko does not say. */
  mintAuthority: boolean | null;
  /** True while someone can still freeze holders' tokens; null when CoinGecko does not say. */
  freezeAuthority: boolean | null;
  /** Whether holders are blocked from selling; null when CoinGecko answers "unknown", as it does for Solana tokens. */
  honeypot: boolean | null;
  /** Share of the supply in the creator's wallet, in percent. */
  devHoldingPct: number | null;
  /** GeckoTerminal's 0–100 score of the token's pools, transactions, creation, info and holders. */
  gtScore: number | null;
  /** Total supply in whole tokens. */
  supply: number | null;
  /** How many wallets hold the token. */
  holders: number | null;
  spread: HolderSpread | null;
}

export interface PriceFacts {
  /** Price of the last trade at or before the post; when CoinGecko's trade search fails, the opening price of the main pool's
  price candle that holds the post. */
  atPost: number | null;
  now: number | null;
  /** Highest price since the post; null when the chart does not reach back to the post. */
  peak: number | null;
  peakAt: number | null;
  /** [time, price] points from the post to now, at most 96. */
  series: Array<[number, number]>;
}

/** CoinGecko's trading windows for a pool, shortest first: 5, 15 and 30 minutes, then 1, 6 and 24 hours. */
export const TRADE_WINDOWS = ['m5', 'm15', 'm30', 'h1', 'h6', 'h24'] as const;
export type TradeWindow = (typeof TRADE_WINDOWS)[number];

/** A pool's trading in one window as CoinGecko counts it: the trades, and the unique wallets that bought and that sold. Each wallet
counts once within this pool, but a wallet that traded in two pools counts in both. */
export interface WindowTrades {
  buys: number;
  sells: number;
  buyers: number;
  sellers: number;
}

export interface PoolFacts {
  address: string;
  name: string;
  /** GeckoTerminal's DEX id, such as `raydium` or `raydium-clmm`. */
  dex: string;
  createdAt: number | null;
  /** The pool's reserve as it reports it, counting the token side at the token's own price. */
  reserveUsd: number;
  /** SOL, USDC or USDT in the pool; null when the pool does not pair with one of them or CoinGecko does not report it. */
  referenceUsd: number | null;
  /** Share of the pool's liquidity that is locked or burned, 0 to 100, as CoinGecko reports it daily; null when it reports none.
  Optional because checks kept in the extension's history may lack it. */
  lockedPct?: number | null;
  /** For a pool on a launchpad's bonding curve: how far the token is to graduating, 0 to 100, and whether it has. Null for any
  other pool; checks kept in the extension's history may lack it. */
  launchpad?: { graduationPct: number | null; completed: boolean } | null;
  /** The pool's trading in each window CoinGecko reports, when the check ran; null when it reports none. Optional because checks
  kept in the extension's history may lack it. */
  trades?: Partial<Record<TradeWindow, WindowTrades>> | null;
}

export interface LiquidityFacts {
  /** Sum of reserve_in_usd across the token's top pools, as the pools report it. */
  claimedUsd: number;
  /** SOL, USDC and USDT actually held in those pools; null when no pool pairs with them. */
  referenceUsd: number | null;
  /** The token's top pools in GeckoTerminal's order. */
  pools: PoolFacts[];
  /** The pool holding the most SOL, USDC or USDT, else the first; the token check links to it on GeckoTerminal. */
  mainPool: { address: string } | null;
}

export interface TopHolder {
  address: string;
  /** CoinGecko's label, such as `LP` for a liquidity pool. */
  label: string | null;
  /** Share of the supply, in percent. */
  pct: number;
  /** Tokens held, in whole tokens. */
  amount: number;
}

/** What XGlance found about one token named in one post. */
export interface TokenCheck {
  postId: string;
  /** The post's author. */
  handle: string;
  postedAt: number;
  token: TokenFacts;
  origin: Origin;
  price: PriceFacts;
  liquidity: LiquidityFacts | null;
  /** The 10 largest holders; null when CoinGecko's holder list (beta) could not be read. */
  topHolders: TopHolder[] | null;
  checkedAt: number;
}

/** One token address named in one post. */
export interface TokenCheckRequestItem {
  postId: string;
  handle: string;
  mint: string;
}

/** Why one item of a batch has no check. `upstream-busy`: the caller's limit or the server's CoinGecko plan was used up. */
export type TokenCheckError = 'invalid-post-id' | 'token-not-found' | 'upstream-unavailable' | 'upstream-busy';

export interface TokenCheckResult {
  postId: string;
  mint: string;
  check?: TokenCheck;
  error?: TokenCheckError;
}

export interface TokenCheckResponse {
  /** One result per requested item, in request order. */
  items: TokenCheckResult[];
}

export const HOLDER_RANGES = ['24h', '7d', '30d', 'all'] as const;
export type HolderRange = (typeof HOLDER_RANGES)[number];

/** A [time, holders] pair. */
export type HolderPoint = [number, number];

export interface HolderHistory {
  /** The latest holder count and its time. */
  latest: HolderPoint;
  /** Points per timeframe, oldest first and ending at the latest count; null when that chart could not be read. */
  series: Record<HolderRange, HolderPoint[] | null>;
  /** The snapshot a timeframe starts from and the latest count; null when CoinGecko's history does not reach back that far. */
  changes: Record<HolderRange, [HolderPoint, HolderPoint] | null>;
  /** True when CoinGecko's 7-day chart holds the token's whole history, so the longer timeframes show the same history. */
  startsWithinWeek: boolean;
}

export interface TopTrader {
  address: string;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  buys: number;
  sells: number;
}

/** What a token check loads only once it is opened: holder history and the top traders, both CoinGecko beta data. */
export interface TokenActivity {
  /** Null when CoinGecko's 7-day holder chart could not be read or is empty. */
  holderHistory: HolderHistory | null;
  /** The 10 traders with the highest realised profit; null when the list could not be read. */
  traders: TopTrader[] | null;
  /** True when a CoinGecko call failed, so a missing part may load on a later try. */
  partial: boolean;
}

/** Units of each requested currency per US dollar, keyed by upper-case currency code. */
export interface ExchangeRates {
  rates: Record<string, number>;
}

/** The answer to a solved puzzle: the pass to send as `Authorization: Bearer <pass>`, and when it stops being accepted. */
export interface PassGrant {
  pass: string;
  expiresAt: number;
}

/** A wallet the X account's owner linked themselves. */
export interface LinkedWallet {
  chain: 'solana' | 'evm';
  address: string;
}

/** The wallet-lookup API's answer for one X handle, as the XGlance API passes it on. */
export interface LinkedWallets {
  /** Only wallets the owner linked themselves. */
  wallets: LinkedWallet[];
  /** False when the wallet-lookup API says its answer is partial, so a missing wallet may only be unknown. */
  complete: boolean;
  /** Present, and false, only when the XGlance API has no wallet-lookup API set up; `wallets` is then empty. */
  lookupEnabled?: false;
}

/** One trade of the checked token by one wallet. */
export interface WalletTrade {
  at: number;
  side: 'buy' | 'sell';
  /** Tokens bought or sold, in whole tokens. */
  amount: number;
  /** The trade's value as CoinGecko prices it; null when it has no price. */
  usd: number | null;
}

export interface WalletTradeHistory {
  address: string;
  /** Oldest first; null when CoinGecko did not answer for this wallet, which says nothing about its trades. */
  trades: WalletTrade[] | null;
  /** True when a 30-day window held more than the 1,500 trades read from it, so some of them are missing. */
  truncated: boolean;
}

/** Trades of one token by a few wallets around one post. */
export interface PostTrades {
  /** Start of the period the trades cover: 30 days before the post. */
  from: number;
  /** End of the period: 30 days after the post, or null while that is still ahead and the period runs to now. */
  to: number | null;
  /** One entry per requested wallet, in request order. */
  wallets: WalletTradeHistory[];
}

/** Wallets whose trades of a token one request may ask for, each costing two CoinGecko calls, and a call more for each further
300 trades a wallet made in a 30-day window. */
export const MAX_WALLETS_PER_REQUEST = 3;

export interface PostTradesRequest {
  postId: string;
  mint: string;
  /** 1 to MAX_WALLETS_PER_REQUEST Solana addresses. */
  wallets: string[];
}

/** A token check of a post kept on Solana devnet as an attestation signed by XGlance. pending: written but not yet confirmed
on Solana. saved: the attestation is on Solana and matches what XGlance saved. unverified: the attestation is missing from Solana
or differs from what XGlance saved. */
export interface SavedPost {
  postId: string;
  mint: string;
  status: 'pending' | 'saved' | 'unverified';
  /** The attestation account on Solana devnet. */
  address: string;
  /** The transaction that wrote it; null until it is sent. */
  signature: string | null;
  savedAt: number;
}

/** What XGlance saves about one token in one post, as UTF-8 JSON with its keys always in this order. Its exact bytes are kept,
because the fingerprint on Solana is made from them. */
export interface SaveRecord {
  version: 1;
  postId: string;
  handle: string;
  name: string;
  /** The post's text as X's embed service gives it, which can end early for a long post. */
  text: string;
  postedAt: number;
  mint: string;
  symbol: string;
  verdict: Verdict;
  /** The token's price in USD at the post, as written on Solana; empty when CoinGecko has none. */
  priceAtPostUsd: string;
  checkedAt: number;
}

/** Whether X still shows a saved post: `on-x`; `not-on-x` once both FxTwitter and X's embed say it is gone (deleted, or its
account suspended or removed); `protected` when only followers can see it; `unknown` before the first check. */
export type PostPresence = 'on-x' | 'not-on-x' | 'protected' | 'unknown';

/** One save as the public proof of a call: everything needed to check it against Solana without trusting XGlance. */
export interface SavedProof {
  postId: string;
  mint: string;
  /** The saved record's exact bytes, base64; it is UTF-8 JSON with the post's author, text and time, the token's symbol,
  the verdict and the price at the post. */
  record: string;
  /** The salt, base64. SHA-256 of the salt followed by the record is the attestation's nonce. */
  salt: string;
  /** The attestation account on Solana devnet and the transaction that wrote it. */
  address: string;
  signature: string;
  savedAt: number;
  presence: PostPresence;
  /** The first check that found the post gone; null while X still shows it or it has not been checked. */
  missingSince: number | null;
  /** The token's price now, from CoinGecko; null when it has none. */
  priceNowUsd: number | null;
}

export interface ProofList {
  /** Newest first. */
  proofs: SavedProof[];
  /** Pass as `before` to read the next page; null on the last page. */
  nextBefore: number | null;
}

/** Proofs per page of GET /v1/proofs. */
export const PROOFS_PER_PAGE = 12;

export type ApiErrorCode = 'invalid-request' | 'pass-required' | 'rate-limited' | 'upstream-unavailable' | 'upstream-busy' | 'not-found' | 'internal-error';

/** Every error response: an RFC 9457 problem document with a `code` to switch on. */
export interface ApiProblem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code: ApiErrorCode;
  instance?: string;
}

/** Items per token-check request; the client sends a few batches in parallel. */
export const MAX_ITEMS_PER_REQUEST = 3;
