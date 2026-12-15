/** Settings read from the environment, plus the fixed limits and timeouts: CoinGecko calls, requests, puzzles, passes and saves. */

export interface Config {
  host: string;
  port: number;
  coinGeckoBaseUrl: string;
  coinGeckoKeyHeader: string;
  coinGeckoKey: string;
  /** Signs passes and puzzles; changing it makes every pass invalid. */
  passSecret: string;
  /** The external wallet-lookup API (`WALLETS_URL`, `WALLETS_KEY`); null when both are unset, and the author's wallets are then
  not shown. Only the URL's origin is kept: the path is always `/v1/linked-wallets/{handle}`. */
  wallets: { url: string; key: string } | null;
  /** Header holding the caller's address, set by the proxy in front; null when callers connect directly. */
  clientIpHeader: string | null;
  /** Solana devnet RPC that saved posts are written to and read from. */
  solanaRpcUrl: string;
  /** The 64-byte key (private, then public half) that signs and pays for saved posts on devnet. */
  devnetKeypair: Uint8Array;
  /** SQLite file holding saved posts. */
  savesDbPath: string;
}

/** A key as solana-keygen writes it: a JSON array of 64 bytes. */
function keypairBytes(text: string): Uint8Array {
  /** JSON.parse quotes the input in its error, so that error is replaced to keep the key out of the log. */
  let bytes: unknown;
  try {
    bytes = JSON.parse(text);
  } catch {
    bytes = null;
  }
  if (!Array.isArray(bytes) || bytes.length !== 64 || !bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)) {
    throw new Error('SOLANA_DEVNET_KEYPAIR must be a JSON array of 64 bytes');
  }
  return Uint8Array.from(bytes as number[]);
}

/** A setting's address, which must be HTTPS, as keys travel in request headers or, for some RPC providers, in the address
itself; a loopback address may use HTTP, for local testing. */
function secureUrl(name: string, value: string): string {
  const url = new URL(value);
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) throw new Error(`${name} must be an https:// address`);
  return value;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

/** Reads and checks the environment; throws on a missing or malformed value so the server never starts half-configured. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT?.trim() || '8787');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535');
  const passSecret = required(env, 'PASS_SECRET');
  if (!/^[A-Za-z0-9_-]{43,}$/.test(passSecret)) throw new Error('PASS_SECRET must be at least 32 random bytes in hex or base64url (openssl rand -hex 32)');
  const walletsUrl = env.WALLETS_URL?.trim();
  const walletsKey = env.WALLETS_KEY?.trim();
  if (Boolean(walletsUrl) !== Boolean(walletsKey)) throw new Error('Set both WALLETS_URL and WALLETS_KEY, or leave both empty');
  return {
    host: env.HOST?.trim() || '127.0.0.1',
    port,
    coinGeckoBaseUrl: secureUrl('CG_BASE_URL', env.CG_BASE_URL?.trim() || 'https://pro-api.coingecko.com/api/v3'),
    coinGeckoKeyHeader: env.CG_KEY_HEADER?.trim() || 'x-cg-pro-api-key',
    coinGeckoKey: required(env, 'COINGECKO_API_KEY'),
    passSecret,
    wallets: walletsUrl && walletsKey ? { url: new URL(secureUrl('WALLETS_URL', walletsUrl)).origin, key: walletsKey } : null,
    clientIpHeader: env.CLIENT_IP_HEADER?.trim().toLowerCase() || null,
    solanaRpcUrl: new URL(secureUrl('SOLANA_RPC_URL', env.SOLANA_RPC_URL?.trim() || 'https://api.devnet.solana.com')).href,
    devnetKeypair: keypairBytes(required(env, 'SOLANA_DEVNET_KEYPAIR')),
    savesDbPath: required(env, 'SAVES_DB_PATH'),
  };
}

/** Saves one pass, one network, and everyone together may make per UTC day; each new save costs the devnet key about 0.001 SOL
of rent. Asking again for a post already saved costs nothing. */
export const SAVES_PER_PASS_PER_DAY = 10;
export const SAVES_PER_NETWORK_PER_DAY = 30;
export const SAVES_PER_DAY = 300;
/** Below this balance the devnet key stops writing saves, 0.01 SOL. */
export const MIN_SAVE_BALANCE_LAMPORTS = 10_000_000n;

/** CoinGecko calls allowed across all callers, below the Analyst plan's 500 a minute and 500,000 a month (16,000 × 31 days is
496,000). The day's count starts again at midnight UTC and after a restart, so restarts can allow more in one day. */
export const COINGECKO_CALLS_PER_MINUTE = 450;
export const COINGECKO_CALLS_PER_DAY = 16_000;
/** CoinGecko calls one pass, and one network, may cause per minute; answers already cached cost nothing. */
export const COINGECKO_CALLS_PER_PASS_PER_MINUTE = 100;
export const COINGECKO_CALLS_PER_NETWORK_PER_MINUTE = 300;
/** CoinGecko calls one pass, and one network, may cause per UTC day, so no single user can use up the plan's day. */
export const COINGECKO_CALLS_PER_PASS_PER_DAY = 500;
export const COINGECKO_CALLS_PER_NETWORK_PER_DAY = 1500;
/** Requests one pass, and one network, may send per minute, cached or not. A network can hold many users (mobile carriers,
offices), so its limit only stops floods. */
export const REQUESTS_PER_PASS_PER_MINUTE = 300;
export const REQUESTS_PER_NETWORK_PER_MINUTE = 1200;
/** Puzzles one network may ask for per minute; each costs the server a key derivation and two signatures. */
export const PUZZLES_PER_NETWORK_PER_MINUTE = 20;

/** Days a pass is accepted; the extension then solves a new puzzle. */
export const PASS_LIFETIME_DAYS = 30;
/** Seconds a puzzle can be solved in; a solved one is accepted once. */
export const PUZZLE_LIFETIME_S = 300;
/** Puzzle difficulty: PBKDF2 rounds per attempt, and the most attempts a puzzle needs; the number needed is drawn from 1 to
that, about half a second on a desktop on average. Each PUZZLES_PER_DIFFICULTY_STEP puzzles a network asks for in one hour
double the attempts, to at most MAX_PUZZLE_DIFFICULTY times the base. */
export const PUZZLE_COST = 1000;
export const PUZZLE_MAX_ATTEMPTS = 4000;
export const PUZZLES_PER_DIFFICULTY_STEP = 10;
export const MAX_PUZZLE_DIFFICULTY = 16;

/** Time a client may take to send its headers and its whole request. */
export const HEADERS_TIMEOUT_MS = 10_000;
export const REQUEST_TIMEOUT_MS = 30_000;
