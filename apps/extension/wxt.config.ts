import preact from '@preact/preset-vite';
import { BRAND, WEBSITE } from '@xglance/shared/brand';
import { defineConfig } from 'wxt';

import { DEFAULT_API_BASE } from './src/lib/api-base';
import { LOGO_ORIGINS } from './src/lib/token-logo';

/** The host permission for a server; the build fails for a remote server without HTTPS. */
function hostPermission(base: string): string {
  const { hostname, origin, protocol } = new URL(base);
  if (protocol !== 'https:' && hostname !== '127.0.0.1' && hostname !== 'localhost') throw new Error(`${origin} must use https`);
  return `${origin}/*`;
}

export default defineConfig({
  srcDir: 'src',
  manifest: () => ({
    name: BRAND,
    description: 'Every Solana token on X, at a glance: real or copy, price since the post, real liquidity and holders. Data provided by CoinGecko.',
    homepage_url: WEBSITE,
    permissions: ['storage'],
    /** The XGlance API and CoinGecko's logo hosts, the only servers the extension calls. */
    host_permissions: [hostPermission(process.env.WXT_API_BASE || DEFAULT_API_BASE), ...LOGO_ORIGINS.map((origin) => `${origin}/*`)],
    web_accessible_resources: [{ resources: ['fonts/Figtree-Variable.woff2', 'fonts/Outfit-Variable.woff2'], matches: ['https://x.com/*'] }],
    action: { default_title: BRAND },
  }),
  vite: () => ({
    plugins: [preact({ devToolsEnabled: false, prefreshEnabled: false })],
  }),
});
