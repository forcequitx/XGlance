/** The XGlance API; set VITE_API_BASE in apps/web/.env to use another one, such as a local server. */
export const API_BASE = (import.meta.env.VITE_API_BASE || 'https://api.xglance.xyz').replace(/\/$/, '');

/** Solana devnet's public RPC. The browser asks it directly, so a proof is checked without trusting XGlance's own API. */
export const DEVNET_RPC = 'https://api.devnet.solana.com';

/** Public devnet addresses, not keys: the Solana Attestation Service program, XGlance's signer, and the credential and schema
derived from that signer. The private key exists only on the API's server, so a new signer means new addresses here. */
export const ATTESTATION_PROGRAM = '22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG';
export const XGLANCE_SIGNER = '5eTbdQF2DkvjXW3ER73w55376EBFB5oUTdYHpZW6cfHV';
export const XGLANCE_CREDENTIAL = '3jrM6CMbhokPxeTa2FS1r3kHHT3LcBVP6T4H4zJWpzK5';
export const XGLANCE_SCHEMA = '85WwNA3U45vEnbwBvF7235oe2gXfpurci4kYkwAX8q76';

/** FxTwitter's public profile API (api.fxtwitter.com, by FxEmbed): free, no key. The browser asks it for each author's current photo. */
export const FXTWITTER_PROFILE_URL = 'https://api.fxtwitter.com/2/profile/';

export const explorerAddressUrl = (address: string) => `https://solscan.io/account/${encodeURIComponent(address)}?cluster=devnet`;
export const xPostUrl = (handle: string, postId: string) => `https://x.com/${encodeURIComponent(handle)}/status/${encodeURIComponent(postId)}`;
export const COINGECKO_URL = 'https://www.coingecko.com';

/** The site's two pages: the landing page, and the saved calls with how to check them. */
export const HOME_PAGE = '/';
export const PROOFS_PAGE = '/proofs/';
