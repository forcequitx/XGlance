import { MAX_ITEMS_PER_REQUEST, type BigTrades, type ExchangeRates, type TokenActivity, type TokenCheckError, type TokenCheckRequestItem, type TokenCheckResponse, type TokenCheckResult } from '@xglance/shared/api';
import { CURRENCIES } from '@xglance/shared/format';

import { ApiError, readApiError } from './api-error';
import { API_BASE, REQUEST_TIMEOUT_MS } from './config';
import { dropPass, getPass } from './pass';
import { cached, readSession, writeSession } from './session-cache';
import { addToHistory, checkKey } from './storage';
import { nowSeconds } from './time';

/** Token-check requests sent at once. */
const PARALLEL_REQUESTS = 4;
/** A check of a post under an hour old changes fast; older ones are re-checked less often. */
const FRESH_TTL_S = 120;
const SETTLED_TTL_S = 900;
const RATES_TTL_S = 1800;
/** Holder history and top traders change slowly; an answer missing a part is asked again sooner. */
const ACTIVITY_TTL_S = 600;
const PARTIAL_ACTIVITY_TTL_S = 60;
/** Big trades of an hour after a post that is still running are asked again after a minute; an hour that has ended does not change. */
const OPEN_HOUR_TTL_S = 60;
const CLOSED_HOUR_TTL_S = 3600;
/** How long the API is left alone after a 429 or 503 that names no Retry-After. */
const DEFAULT_BUSY_S = 30;

/** Routes that share one wait after a 429 or 503: the wallet lookup is limited by the wallet-lookup API on its own, and saves by
their daily limits and the devnet key, so their refusals must not hold up token checks or the lookups that show a post is saved. */
type BusyGroup = 'token-data' | 'wallets' | 'saves' | 'save-lookups';

/** Until when (unix seconds) the API asked each group to be left alone; requests before then fail at once as busy. */
const busyUntil: Record<BusyGroup, number> = { 'token-data': 0, wallets: 0, saves: 0, 'save-lookups': 0 };

/** Calls the XGlance API with this install's pass. A refused pass is replaced once and the request sent again. */
export async function request<T>(path: string, init: RequestInit = {}, group: BusyGroup = 'token-data', mayRenewPass = true): Promise<T> {
  if (nowSeconds() < busyUntil[group]) throw new ApiError(429, 'rate-limited', busyUntil[group] - nowSeconds());
  const pass = await getPass();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pass}`, ...init.headers },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 401 && mayRenewPass) {
    await dropPass(pass);
    return request(path, init, group, false);
  }
  if (!res.ok) {
    const error = await readApiError(res);
    if (res.status === 429 || res.status === 503) busyUntil[group] = nowSeconds() + (error.retryAfter ?? DEFAULT_BUSY_S);
    throw error;
  }
  return (await res.json()) as T;
}

/** The error every item of a failed batch gets: busy when the API or CoinGecko asked to slow down. */
const batchError = (e: unknown): TokenCheckError => (e instanceof ApiError && (e.status === 429 || e.code === 'upstream-busy') ? 'upstream-busy' : 'upstream-unavailable');

/** Sends items in batches of MAX_ITEMS_PER_REQUEST, a few requests at a time. A failed request fails its own batch only. */
async function fetchChecks(items: TokenCheckRequestItem[]): Promise<TokenCheckResult[]> {
  const results = new Map<string, TokenCheckResult>();
  const batches: TokenCheckRequestItem[][] = [];
  for (let i = 0; i < items.length; i += MAX_ITEMS_PER_REQUEST) batches.push(items.slice(i, i + MAX_ITEMS_PER_REQUEST));
  for (let i = 0; i < batches.length; i += PARALLEL_REQUESTS) {
    await Promise.all(
      batches.slice(i, i + PARALLEL_REQUESTS).map(async (batch) => {
        try {
          const res = await request<TokenCheckResponse>('/v1/token-checks', { method: 'POST', body: JSON.stringify({ items: batch }) });
          for (const result of res.items) results.set(checkKey(result), result);
        } catch (e) {
          const error = batchError(e);
          for (const item of batch) results.set(checkKey(item), { postId: item.postId, mint: item.mint, error });
        }
      }),
    );
  }
  return items.map((item) => results.get(checkKey(item)) ?? { postId: item.postId, mint: item.mint, error: 'upstream-unavailable' });
}

const checksInFlight = new Map<string, Promise<TokenCheckResult>>();
const checkTtl = (result: TokenCheckResult) => (result.check && nowSeconds() - result.check.postedAt < 3600 ? FRESH_TTL_S : SETTLED_TTL_S);

/** Token checks for the requested items: fresh ones from the session cache, items already being checked shared, the rest from the API. */
export async function getTokenChecks(items: TokenCheckRequestItem[]): Promise<TokenCheckResult[]> {
  const hits = await readSession<TokenCheckResult>(items.map(checkKey));
  const results = new Map<string, Promise<TokenCheckResult>>();
  const missing: TokenCheckRequestItem[] = [];
  items.forEach((item, n) => {
    const key = checkKey(item);
    const hit = hits[n];
    if (hit) results.set(key, Promise.resolve(hit));
    else if (checksInFlight.has(key)) results.set(key, checksInFlight.get(key)!);
    /** The same post can be on screen twice; it is asked about once. */
    else if (!missing.some((other) => checkKey(other) === key)) missing.push(item);
  });
  if (missing.length) {
    const fetching = fetchChecks(missing);
    missing.forEach((item, n) => {
      const key = checkKey(item);
      const result = fetching.then((fetched) => fetched[n]!);
      checksInFlight.set(key, result);
      results.set(key, result);
      void result.finally(() => checksInFlight.delete(key));
    });
    /** An address that is no token, such as a wallet, is remembered too, so a post X shows again is not asked about again. */
    void fetching.then((fetched) => {
      addToHistory(fetched);
      return writeSession(fetched.filter((r) => r.check || r.error === 'token-not-found').map((r) => ({ key: checkKey(r), value: r, ttl: checkTtl(r) })));
    });
  }
  return Promise.all(items.map((item) => results.get(checkKey(item))!));
}

/** Holder history and top traders for an opened token check; null when the request fails. `fresh` asks the API again instead of
using the cached answer, for a reader who presses Try again. */
export function getTokenActivity(mint: string, fresh = false): Promise<TokenActivity | null> {
  return cached(`activity:${mint}`, (a: TokenActivity) => (a.partial ? PARTIAL_ACTIVITY_TTL_S : ACTIVITY_TTL_S), () => request<TokenActivity>(`/v1/tokens/${encodeURIComponent(mint)}/activity`), fresh).catch(() => null);
}

/** Big trades of the token in the hour after the post; null when the request fails. */
export function getBigTrades({ postId, mint }: TokenCheckRequestItem): Promise<BigTrades | null> {
  return cached(`big-trades:${postId}:${mint}`, (trades: BigTrades) => (trades.to === null ? OPEN_HOUR_TTL_S : CLOSED_HOUR_TTL_S), () =>
    request<BigTrades>(`/v1/big-trades/${encodeURIComponent(postId)}/${encodeURIComponent(mint)}`),
  ).catch(() => null);
}

/** Units of each supported currency per US dollar. */
export function getExchangeRates(): Promise<Record<string, number> | null> {
  return cached('exchange-rates', RATES_TTL_S, () => request<ExchangeRates>(`/v1/exchange-rates?currencies=${CURRENCIES.join(',').toLowerCase()}`).then((r) => r.rates)).catch(() => null);
}
