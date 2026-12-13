import { DEFAULT_API_BASE } from './servers';

/** Base URL of the XGlance API: WXT_API_BASE from .env.production in builds (the live API), from .env in `wxt` dev. */
export const API_BASE = (import.meta.env.WXT_API_BASE || DEFAULT_API_BASE).replace(/\/$/, '');

/** How long the extension waits for the API to answer. */
export const REQUEST_TIMEOUT_MS = 25_000;

/** Currencies the settings offer; rates come from the API's CoinGecko exchange-rate route. */
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'NGN', 'BRL', 'TRY'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Token addresses the content script sends the background in one message, which splits them into API batches. */
export const ITEMS_PER_MESSAGE = 24;

/** Token checks kept for the popup dashboard, newest first. */
export const HISTORY_LIMIT = 150;

export const X_HOME_URL = 'https://x.com/home';
export const xPostUrl = (handle: string, postId: string) => `https://x.com/${handle}/status/${postId}`;
export const geckoTerminalPoolUrl = (address: string) => `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(address)}`;
/** Saved posts are attestations on Solana devnet. */
export const explorerAddressUrl = (address: string) => `https://solscan.io/account/${encodeURIComponent(address)}?cluster=devnet`;
