import { getConnInfo } from '@hono/node-server/conninfo';
import { MAX_ITEMS_PER_REQUEST, MAX_WALLETS_PER_REQUEST, type ExchangeRates, type LinkedWallets, type PostProofs, type TokenCheckRequestItem, type TokenCheckResponse } from '@xglance/shared/api';
import { isSolanaAddress, isTokenMint } from '@xglance/shared/solana';
import { isPostId, isXHandle, postIdToUnixSeconds } from '@xglance/shared/x-post';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { createMiddleware } from 'hono/factory';
import { requestId, type RequestIdVariables } from 'hono/request-id';

import { CoinGecko, UpstreamError, type CoinGeckoSource } from './coingecko/client.ts';
import { exchangeRates } from './coingecko/exchange-rates.ts';
import { tokenPrices } from './coingecko/onchain.ts';
import type { Config } from './config.ts';
import { problem } from './http/problem.ts';
import { networkKey, OverLimitError, type Limits } from './limits.ts';
import type { Pass, Passes } from './passes.ts';
import { SavesUnavailableError } from './saves/attestation.ts';
import { SaveError, type Saves } from './saves/saves.ts';
import { MINUTE_S, nowSeconds } from './time.ts';
import { tokenActivity } from './token-check/activity.ts';
import { checkTokens } from './token-check/batch.ts';
import { bigTradesAfter } from './token-check/big-trades.ts';
import { postTrades } from './token-check/post-trades.ts';
import { lookupLinkedWallets, WalletLookupError } from './wallets.ts';
import { EmbedUnavailableError } from './x/post-embed.ts';

const REQUEST_ID_HEADER = 'Request-Id';
const MAX_BODY_BYTES = 8 * 1024;
const MAX_CURRENCIES = 20;

type AppEnv = { Variables: RequestIdVariables & { clientIp: string; network: string; pass: Pass } };

interface Services {
  config: Config;
  limits: Limits;
  passes: Passes;
  coinGecko: CoinGeckoSource;
  saves: Saves;
}

/** The caller's address: from the header the proxy in front sets, else from the socket. In a list such as X-Forwarded-For the
last entry is the one the proxy added; earlier entries are whatever the caller sent. */
function clientIp(c: Context, header: string | null): string {
  const forwarded = header ? c.req.header(header)?.split(',').at(-1)?.trim() : undefined;
  return forwarded || getConnInfo(c).remote.address || 'unknown';
}

/** Logs an error under its request ID, cut short and quoted so no long or multi-line text reaches the log. */
const logError = (c: Context<AppEnv>, what: string, e: unknown) => console.error(`${what} ${c.get('requestId')}: ${JSON.stringify(String(e).slice(0, 160))}`);

/** A used-up limit as a problem response: 429 for the caller's own limit, 503 for one everyone shares (the CoinGecko plan, the
day's saves). */
const limitProblem = (c: Context, e: OverLimitError) => (e.code === 'rate-limited' ? problem(c, 429, 'rate-limited', 'Too many requests from this install or network.', e.retryAfter) : problem(c, 503, 'upstream-busy', undefined, e.retryAfter));

/** A failed CoinGecko lookup as a problem response; CoinGecko's own 429 asks the client to wait a minute. */
function upstreamProblem(c: Context<AppEnv>, e: unknown): Response {
  if (e instanceof OverLimitError) return limitProblem(c, e);
  if (!(e instanceof UpstreamError)) logError(c, 'lookup failed', e);
  return e instanceof UpstreamError && e.code === 'upstream-busy' ? problem(c, 503, e.code, undefined, MINUTE_S) : problem(c, 502, 'upstream-unavailable');
}

/** Counts a request that has no valid pass against its network; a 429 when the network is over its limit, else null. */
async function refuseNetworkFlood(c: Context<AppEnv>, limits: Limits): Promise<Response | null> {
  try {
    await limits.requestWithoutPass(c.get('network'));
    return null;
  } catch (e) {
    if (e instanceof OverLimitError) return limitProblem(c, e);
    throw e;
  }
}

/** One post and the one token it names by its Solana address. The handle is only echoed back here; saving checks it against X. */
function parseItem(item: unknown): TokenCheckRequestItem | null {
  const { postId, handle, mint } = (item ?? {}) as Record<string, unknown>;
  if (typeof postId !== 'string' || !isPostId(postId)) return null;
  if (typeof handle !== 'string' || !isXHandle(handle)) return null;
  if (typeof mint !== 'string' || !isTokenMint(mint)) return null;
  return { postId, handle, mint };
}

function parseItems(body: unknown): TokenCheckRequestItem[] | null {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS_PER_REQUEST) return null;
  const parsed = items.map(parseItem);
  return parsed.every((item): item is TokenCheckRequestItem => item !== null) ? parsed : null;
}

/** A failed save or saved-post lookup as a problem response. */
function saveProblem(c: Context<AppEnv>, e: unknown, action: 'save' | 'save lookup'): Response {
  if (e instanceof OverLimitError) return limitProblem(c, e);
  if (e instanceof SaveError) {
    if (e.code === 'post-not-found') return problem(c, 404, 'not-found', 'X shows no public post with that ID.');
    if (e.code === 'author-mismatch') return problem(c, 400, 'invalid-request', 'The post is by another account than the handle sent.');
    if (e.code === 'token-not-in-post') return problem(c, 400, 'invalid-request', 'The post does not name this token in its text, links or price cards.');
    if (e.code === 'token-not-found') return problem(c, 404, 'not-found', 'No token was found at that address.');
    if (e.code === 'invalid-post-id') return problem(c, 400, 'invalid-request', 'The post ID holds no time.');
    if (e.code === 'upstream-busy') return problem(c, 503, 'upstream-busy', undefined, MINUTE_S);
    return problem(c, 502, 'upstream-unavailable');
  }
  if (e instanceof SavesUnavailableError) {
    logError(c, 'saving unavailable', e);
    return problem(c, 503, 'upstream-unavailable', 'Saving on Solana is paused.');
  }
  logError(c, e instanceof EmbedUnavailableError ? 'X embed failed' : `${action} failed`, e);
  return problem(c, 502, 'upstream-unavailable');
}

/** Accepts a post ID that holds a time, a token address, and 1 to MAX_WALLETS_PER_REQUEST Solana addresses; repeated ones count once. */
function parsePostTradesRequest(body: unknown): { postedAt: number; mint: string; wallets: string[] } | null {
  const { postId, mint, wallets } = (body ?? {}) as Record<string, unknown>;
  const postedAt = typeof postId === 'string' ? postIdToUnixSeconds(postId) : null;
  if (postedAt === null || typeof mint !== 'string' || !isTokenMint(mint)) return null;
  if (!Array.isArray(wallets) || !wallets.every((w): w is string => typeof w === 'string' && isSolanaAddress(w))) return null;
  const unique = [...new Set(wallets)];
  return unique.length >= 1 && unique.length <= MAX_WALLETS_PER_REQUEST ? { postedAt, mint, wallets: unique } : null;
}

export function createApp({ config, limits, passes, coinGecko, saves }: Services): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const tooLarge = bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => problem(c, 413, 'invalid-request', 'The request body is too large.') });

  /** A length limit of 0 refuses any ID a caller sends, so every ID in the log is the server's own. */
  app.use(requestId({ headerName: REQUEST_ID_HEADER, limitLength: 0 }));

  app.get('/health', (c) => c.json({ ok: true }));

  /** Browsers may read the public proofs from any page, the website among them; other routes answer only `chrome-extension://`
  pages, from any extension. CORS is not the access control here: every data route needs a pass, every route counts against
  limits, and no route uses cookies. */
  app.use(
    '/v1/*',
    cors({
      origin: (origin, c) => (c.req.path === '/v1/proofs' || c.req.path.startsWith('/v1/proofs/') ? '*' : origin.startsWith('chrome-extension://') ? origin : null),
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['Content-Type', 'Authorization'],
      exposeHeaders: [REQUEST_ID_HEADER, 'Retry-After'],
      maxAge: 600,
    }),
  );

  app.use('/v1/*', async (c, next) => {
    const ip = clientIp(c, config.clientIpHeader);
    c.set('clientIp', ip);
    c.set('network', networkKey(ip));
    await next();
  });

  /** Lets a request through only with a valid pass, counting one request against the pass and its network; a request without one
  counts against its network alone. */
  const requirePass = createMiddleware<AppEnv>(async (c, next) => {
    const pass = passes.verify(c.req.header('Authorization'));
    if (!pass) {
      const refused = await refuseNetworkFlood(c, limits);
      if (refused) return refused;
      c.header('WWW-Authenticate', 'Bearer');
      return problem(c, 401, 'pass-required', 'Solve a puzzle from POST /v1/puzzles, send it to POST /v1/passes, and send the pass as "Authorization: Bearer <pass>".');
    }
    c.set('pass', pass);
    try {
      await limits.request(pass.id, c.get('network'));
    } catch (e) {
      if (e instanceof OverLimitError) return limitProblem(c, e);
      throw e;
    }
    await next();
  });

  /** CoinGecko access for this request; each lookup that reaches CoinGecko counts against the caller's limits and the plan. */
  const coinGeckoFor = (c: Context<AppEnv>) => new CoinGecko(coinGecko, () => limits.coinGeckoCall(c.get('pass').id, c.get('network')));

  /** A signed puzzle, harder for a network that asked for many in its current hour. */
  app.post('/v1/puzzles', async (c) => {
    try {
      const difficulty = await limits.puzzle(c.get('network'));
      c.header('Cache-Control', 'no-store');
      return c.json(await passes.puzzle(difficulty));
    } catch (e) {
      if (e instanceof OverLimitError) return limitProblem(c, e);
      throw e;
    }
  });

  /** A pass for a solved puzzle: `{ challenge, solution }` in, `{ pass, expiresAt }` out. Each puzzle is accepted once. */
  app.post('/v1/passes', tooLarge, async (c) => {
    const refused = await refuseNetworkFlood(c, limits);
    if (refused) return refused;
    const grant = await passes.redeem(await c.req.json().catch(() => null));
    if (!grant) return problem(c, 400, 'invalid-request', 'Send { challenge, solution } for an unexpired puzzle from POST /v1/puzzles, solved and not used before.');
    c.header('Cache-Control', 'no-store');
    return c.json(grant);
  });

  /** Token checks for the tokens in a few posts, one result per item in request order. */
  app.post('/v1/token-checks', requirePass, tooLarge, async (c) => {
    const items = parseItems(await c.req.json().catch(() => null));
    if (!items) return problem(c, 400, 'invalid-request', `Send { items: [{ postId, handle, mint }] } with 1 to ${MAX_ITEMS_PER_REQUEST} items.`);
    const body: TokenCheckResponse = { items: await checkTokens(coinGeckoFor(c), items, (e) => logError(c, 'token check failed', e)) };
    c.header('Cache-Control', 'no-store');
    return c.json(body);
  });

  /** Holder history and top traders for one token, loaded when a token check is opened. */
  app.get('/v1/tokens/:mint/activity', requirePass, async (c) => {
    const mint = c.req.param('mint');
    if (!isTokenMint(mint)) return problem(c, 400, 'invalid-request', 'The path must hold a Solana token address.');
    try {
      const activity = await tokenActivity(coinGeckoFor(c), mint);
      /** A partial answer is not cached, so the missing part loads on the next try. */
      c.header('Cache-Control', activity.partial ? 'no-store' : 'private, max-age=300');
      return c.json(activity);
    } catch (e) {
      return upstreamProblem(c, e);
    }
  });

  /** Trades of one token by a few wallets around one post, for the Poster tab. Wallets go in the body, so the proxy's access log never pairs them with a caller. */
  app.post('/v1/post-trades', requirePass, tooLarge, async (c) => {
    const request = parsePostTradesRequest(await c.req.json().catch(() => null));
    if (!request) return problem(c, 400, 'invalid-request', `Send { postId, mint, wallets } with 1 to ${MAX_WALLETS_PER_REQUEST} Solana wallet addresses.`);
    try {
      const trades = await postTrades(coinGeckoFor(c), request.postedAt, request.mint, request.wallets);
      c.header('Cache-Control', 'no-store');
      return c.json(trades);
    } catch (e) {
      return upstreamProblem(c, e);
    }
  });

  /** Big trades of one token in the hour after one post, for the Buyers tab, loaded when it opens. */
  app.get('/v1/big-trades/:postId/:mint', requirePass, async (c) => {
    const { postId, mint } = c.req.param();
    const postedAt = isPostId(postId) ? postIdToUnixSeconds(postId) : null;
    if (postedAt === null || !isTokenMint(mint)) return problem(c, 400, 'invalid-request', 'The path must hold a post ID and a Solana token address.');
    try {
      const now = nowSeconds();
      const trades = await bigTradesAfter(coinGeckoFor(c), Math.min(postedAt, now), mint, now);
      c.header('Cache-Control', 'no-store');
      return c.json(trades);
    } catch (e) {
      return upstreamProblem(c, e);
    }
  });

  /** Units of each requested currency per US dollar; anything but three letters is ignored. */
  app.get('/v1/exchange-rates', requirePass, async (c) => {
    const currencies = (c.req.query('currencies') ?? 'usd').toLowerCase().split(',').filter((code) => /^[a-z]{3}$/.test(code)).slice(0, MAX_CURRENCIES);
    try {
      const body: ExchangeRates = { rates: await exchangeRates(coinGeckoFor(c), currencies) };
      c.header('Cache-Control', 'private, max-age=1800');
      return c.json(body);
    } catch (e) {
      return upstreamProblem(c, e);
    }
  });

  /** The wallets an X account's owner linked themselves, from the external wallet-lookup API. Without one set up, the answer says
  so with `lookupEnabled: false` instead of failing, and the extension shows that wallet lookup is off. */
  app.get('/v1/wallets/:handle', requirePass, async (c) => {
    const handle = c.req.param('handle');
    if (!isXHandle(handle)) return problem(c, 400, 'invalid-request', 'The path must hold an X handle.');
    if (!config.wallets) return c.json({ wallets: [], complete: false, lookupEnabled: false } satisfies LinkedWallets);
    try {
      const lookup = await lookupLinkedWallets(config.wallets, handle, c.get('pass').id, c.get('clientIp'));
      c.header('Cache-Control', 'no-store');
      return c.json(lookup);
    } catch (e) {
      if (e instanceof WalletLookupError && e.code === 'rate-limited') return problem(c, 429, 'rate-limited', 'Too many wallet lookups right now.', e.retryAfter ?? MINUTE_S);
      logError(c, 'wallet lookup failed', e);
      return problem(c, 502, 'upstream-unavailable');
    }
  });

  /** Saves a post's token check on Solana devnet: `{ postId, handle, mint }` in, the saved post out; 202 and `pending` while
  Solana has not confirmed it yet. Saving a post again returns the first save. */
  app.post('/v1/saves', requirePass, tooLarge, async (c) => {
    const item = parseItem(await c.req.json().catch(() => null));
    if (!item) return problem(c, 400, 'invalid-request', 'Send { postId, handle, mint } for one post and one Solana token address.');
    try {
      const saved = await saves.save(item, {
        cg: coinGeckoFor(c),
        countSave: () => limits.save(c.get('pass').id, c.get('network')),
        giveBackSave: () => limits.giveBackSave(c.get('pass').id, c.get('network')),
      });
      c.header('Cache-Control', 'no-store');
      return c.json(saved, saved.status === 'saved' ? 200 : 202);
    } catch (e) {
      return saveProblem(c, e, 'save');
    }
  });

  /** A saved post's token check as its attestation on Solana devnet shows it now; 404 when it is not saved. */
  app.get('/v1/saves/:postId/:mint', requirePass, async (c) => {
    const { postId, mint } = c.req.param();
    if (!isPostId(postId) || !isTokenMint(mint)) return problem(c, 400, 'invalid-request', 'The path must hold a post ID and a Solana token address.');
    try {
      const saved = await saves.find(postId, mint);
      if (!saved) return problem(c, 404, 'not-found', 'This token check of the post is not saved.');
      c.header('Cache-Control', 'no-store');
      return c.json(saved);
    } catch (e) {
      return saveProblem(c, e, 'save lookup');
    }
  });

  /** The public proofs of calls for the website: a page of confirmed saves with their records and salts, whether X still shows
  each post, and each token's price now. It needs no pass and counts against the caller's network; `before` takes `nextBefore`. */
  app.get('/v1/proofs', async (c) => {
    const refused = await refuseNetworkFlood(c, limits);
    if (refused) return refused;
    const before = c.req.query('before');
    const cursor = before === undefined ? null : Number(before);
    if (cursor !== null && (!Number.isSafeInteger(cursor) || cursor < 1)) return problem(c, 400, 'invalid-request', 'before must be a positive whole number from nextBefore.');
    /** A visitor has no pass, so CoinGecko calls are counted against their network in the pass's place too. */
    const network = c.get('network');
    const cg = new CoinGecko(coinGecko, () => limits.coinGeckoCall(`site:${network}`, network));
    try {
      const body = await saves.proofs(cursor, (mints) => tokenPrices(cg, mints));
      c.header('Cache-Control', 'public, max-age=30');
      return c.json(body);
    } catch (e) {
      logError(c, 'proofs failed', e);
      return problem(c, 502, 'upstream-unavailable');
    }
  });

  /** The public proofs of one post, so a call can be linked to and found by its post ID, also after X removed the post; 404 when
  no call from the post is saved. Public like /v1/proofs, and counted the same way. */
  app.get('/v1/proofs/:postId', async (c) => {
    const refused = await refuseNetworkFlood(c, limits);
    if (refused) return refused;
    const postId = c.req.param('postId');
    if (!isPostId(postId)) return problem(c, 400, 'invalid-request', 'The path must hold a post ID.');
    const network = c.get('network');
    const cg = new CoinGecko(coinGecko, () => limits.coinGeckoCall(`site:${network}`, network));
    try {
      const proofs = await saves.proofsOfPost(postId, (mints) => tokenPrices(cg, mints));
      if (!proofs.length) return problem(c, 404, 'not-found', 'No call from this post is saved.');
      c.header('Cache-Control', 'public, max-age=30');
      return c.json({ proofs } satisfies PostProofs);
    } catch (e) {
      logError(c, 'post proofs failed', e);
      return problem(c, 502, 'upstream-unavailable');
    }
  });

  app.notFound((c) => problem(c, 404, 'not-found'));

  app.onError((e, c) => {
    logError(c, 'unhandled', e);
    return problem(c, 500, 'internal-error');
  });

  return app;
}
