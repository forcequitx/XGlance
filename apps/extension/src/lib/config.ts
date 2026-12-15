import { DEFAULT_API_BASE } from './api-base';

/** Base URL of the XGlance API: WXT_API_BASE from .env.production in builds (the live API), from .env in `wxt` dev. */
export const API_BASE = (import.meta.env.WXT_API_BASE || DEFAULT_API_BASE).replace(/\/$/, '');

/** How long the extension waits for the API to answer. */
export const REQUEST_TIMEOUT_MS = 25_000;

/** Token addresses the content script sends the background in one message, which splits them into API batches. */
export const ITEMS_PER_MESSAGE = 24;

/** Token checks kept for the popup dashboard, newest first. */
export const HISTORY_LIMIT = 150;

export const X_HOME_URL = 'https://x.com/home';
export const geckoTerminalPoolUrl = (address: string) => `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(address)}`;
