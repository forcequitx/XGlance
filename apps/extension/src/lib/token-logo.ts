import type { TokenCheck } from '@xglance/shared/api';

/** Origins CoinGecko serves token logos from. The manifest grants them so the background can read logos without CORS
headers, which assets.geckoterminal.com never sends; logos from any other origin are not loaded. */
export const LOGO_ORIGINS = ['https://coin-images.coingecko.com', 'https://assets.geckoterminal.com'];

export const isLogoUrl = (url: string) => URL.canParse(url) && LOGO_ORIGINS.includes(new URL(url).origin);

/** The token's own logo, or, for the original token only, the logo of the coin CoinGecko lists for it: a copy never borrows
the real coin's logo. */
export const tokenLogo = (check: TokenCheck) => check.token.image ?? (check.origin.verdict === 'original' ? check.origin.listed?.image : null) ?? null;
