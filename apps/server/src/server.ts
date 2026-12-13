import { serve } from '@hono/node-server';

import { createApp } from './app.ts';
import { CoinGeckoSource } from './coingecko/client.ts';
import { HEADERS_TIMEOUT_MS, loadConfig, REQUEST_TIMEOUT_MS } from './config.ts';
import { Limits } from './limits.ts';
import { Passes } from './passes.ts';
import { DevnetAttestations } from './saves/attestation.ts';
import { Saves } from './saves/saves.ts';
import { SaveStore } from './saves/store.ts';

const config = loadConfig(process.env);
const limits = new Limits();
const attestations = new DevnetAttestations(config.solanaRpcUrl, config.devnetKeypair);
/** A key whose two halves do not match is refused here, before the server listens, not on the first save. */
const keyAddress = await attestations.keyAddress().catch(() => {
  console.error('SOLANA_DEVNET_KEYPAIR is not a valid key pair: its public half does not match its private half');
  process.exit(1);
});
const saves = new Saves(new SaveStore(config.savesDbPath), attestations);
const app = createApp({ config, limits, passes: new Passes(config.passSecret), coinGecko: new CoinGeckoSource(config, limits), saves });

/** Idle connections stay open longer than the proxy in front keeps them (Caddy: 2 minutes), so the proxy never sends a request
on a connection this server has just closed. */
const KEEP_ALIVE_TIMEOUT_MS = 130_000;
const serverOptions = { headersTimeout: HEADERS_TIMEOUT_MS, requestTimeout: REQUEST_TIMEOUT_MS, keepAliveTimeout: KEEP_ALIVE_TIMEOUT_MS };
const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port, serverOptions }, (info) => {
  console.info(`XGlance API listening on http://${info.address}:${info.port}`);
});
/** The key's public address, so the balance to top up on devnet can be found from the log. */
console.info(`Saved posts are signed on Solana devnet by ${keyAddress}`);

/** Stops accepting requests and lets open ones finish, for at most 10 seconds. */
function shutdown(signal: string): void {
  console.info(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
