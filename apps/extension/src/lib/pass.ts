import { storage } from '#imports';
import type { PassGrant } from '@xglance/shared/api';
import { solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';

import { ApiError, readApiError } from './api-error';
import { API_BASE, REQUEST_TIMEOUT_MS } from './config';
import { nowSeconds } from './time';

/** The pass the XGlance API signed for this install after it solved a puzzle; the API's limits count per pass. */
const passItem = storage.defineItem<PassGrant | null>('local:pass', { fallback: null });
/** When this install may next try to get a pass after a failed attempt, in unix seconds; kept in session storage so the wait
holds when Chrome restarts the service worker, and ends when the browser closes. Content scripts cannot use session storage,
so only the background loads this module. */
const passRetryAtItem = storage.defineItem<number>('session:passRetryAt', { fallback: 0 });

/** A pass is replaced this long before it expires, so a request never goes out with one about to run out. */
const RENEW_BEFORE_S = 3600;
/** The longest a puzzle is worked on: the hardest one the API sets takes about 15 seconds on a desktop. */
const SOLVE_TIMEOUT_MS = 120_000;
/** After a failed attempt to get a pass, the next one waits this long, or as long as the API's Retry-After asks. Every puzzle
asked for makes the next ones from the same network harder, so failing attempts must not repeat at once. */
const RETRY_AFTER_FAILURE_S = 60;
/** Chrome stops an extension's service worker after 30 seconds without an extension API call, which would lose a puzzle being
solved; a cheap call this often keeps it running. */
const KEEP_ALIVE_MS = 20_000;

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw await readApiError(res);
  return (await res.json()) as T;
}

/** Asks the API for a puzzle, solves it in the background, and keeps the pass the API gives for it. */
async function obtainPass(): Promise<string> {
  const keepAlive = setInterval(() => void browser.runtime.getPlatformInfo(), KEEP_ALIVE_MS);
  try {
    const challenge = await postJson<Challenge>('/v1/puzzles');
    const solution = await solveChallenge({ challenge, deriveKey, timeout: SOLVE_TIMEOUT_MS });
    if (!solution) throw new Error('The XGlance API puzzle was not solved in time');
    const grant = await postJson<PassGrant>('/v1/passes', { challenge, solution });
    await passItem.setValue(grant);
    return grant.pass;
  } catch (e) {
    await passRetryAtItem.setValue(nowSeconds() + ((e instanceof ApiError && e.retryAfter) || RETRY_AFTER_FAILURE_S));
    throw e;
  } finally {
    clearInterval(keepAlive);
  }
}

let obtaining: Promise<string> | null = null;

/** The pass this install sends with every API request; a missing or expiring one is replaced first, once for all callers.
While a failed attempt's wait runs, an expiring pass that still works is sent, and with none it fails at once as rate-limited. */
export async function getPass(): Promise<string> {
  const saved = await passItem.getValue();
  if (saved && saved.expiresAt - RENEW_BEFORE_S > nowSeconds()) return saved.pass;
  const retryAt = await passRetryAtItem.getValue();
  if (retryAt > nowSeconds()) {
    if (saved && saved.expiresAt > nowSeconds()) return saved.pass;
    throw new ApiError(429, 'rate-limited', retryAt - nowSeconds());
  }
  obtaining ??= renewedPass().finally(() => {
    obtaining = null;
  });
  return obtaining;
}

/** A caller that read the stored pass just before another caller saved a new one would start a second puzzle; reading it again
first sends the new pass instead. */
async function renewedPass(): Promise<string> {
  const saved = await passItem.getValue();
  return saved && saved.expiresAt - RENEW_BEFORE_S > nowSeconds() ? saved.pass : obtainPass();
}

/** Forgets a pass the API refused, unless it was already replaced, so the next request gets a new one. */
export async function dropPass(pass: string): Promise<void> {
  if ((await passItem.getValue())?.pass === pass) await passItem.removeValue();
}
