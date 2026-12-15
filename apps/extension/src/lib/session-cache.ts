import { storage } from '#imports';

import { nowSeconds } from './time';

const SESSION_PREFIX = 'session:';

interface Cached<T> {
  /** Unix seconds after which the value is stale. */
  expires: number;
  value: T;
}

const sessionKey = (key: string) => `${SESSION_PREFIX}${key}` as const;

/** Frees room in the 10 MB session store: the expired entries or, when none has expired, the half that expires soonest. Only
cache entries count; other session keys, such as the pass retry time, are left alone. */
async function pruneSession(): Promise<void> {
  const all = (Object.entries(await browser.storage.session.get(null)) as Array<[string, unknown]>).filter((entry): entry is [string, Cached<unknown>] => typeof (entry[1] as Partial<Cached<unknown>> | null)?.expires === 'number');
  const expired = all.filter(([, v]) => v.expires <= nowSeconds()).map(([k]) => k);
  if (expired.length) await browser.storage.session.remove(expired);
  else {
    const oldest = all.sort((a, b) => a[1].expires - b[1].expires).slice(0, Math.ceil(all.length / 2));
    await browser.storage.session.remove(oldest.map(([k]) => k));
  }
}

/** Writes values that stay fresh for their `ttl` seconds; when the store is full, room is freed and the write is tried once
more. It never rejects: an answer that cannot be cached is still used. */
export async function writeSession(entries: Array<{ key: string; value: unknown; ttl: number }>): Promise<void> {
  if (!entries.length) return;
  const items = entries.map((e) => ({ key: sessionKey(e.key), value: { expires: nowSeconds() + e.ttl, value: e.value } satisfies Cached<unknown> }));
  await storage
    .setItems(items)
    .catch(() => pruneSession().then(() => storage.setItems(items)))
    /** The cache only spares repeat requests, so a write that fails even after pruning is skipped. */
    .catch(() => undefined);
}

/** Fresh values for the keys, in the same order; undefined where a key is missing or expired. */
export async function readSession<T>(keys: string[]): Promise<Array<T | undefined>> {
  const hits = await storage.getItems(keys.map(sessionKey));
  return hits.map((hit) => {
    const entry = hit.value as Cached<T> | null | undefined;
    return entry && entry.expires > nowSeconds() ? entry.value : undefined;
  });
}

const loadsInFlight = new Map<string, Promise<unknown>>();

/** Session cache shared across service-worker restarts and cleared when the browser closes; `ttl` may depend on the
loaded value. Concurrent loads of a key share one request, and a failed load is not cached. `fresh` skips a stored value and
stores the new one in its place. */
export async function cached<T>(key: string, ttl: number | ((value: T) => number), load: () => Promise<T>, fresh = false): Promise<T> {
  const hit = fresh ? null : await storage.getItem<Cached<T>>(sessionKey(key));
  if (hit && hit.expires > nowSeconds()) return hit.value;
  const pending = loadsInFlight.get(key);
  if (pending) return pending as Promise<T>;
  const loading = load()
    .then(async (value) => {
      await writeSession([{ key, value, ttl: typeof ttl === 'number' ? ttl : ttl(value) }]);
      return value;
    })
    .finally(() => loadsInFlight.delete(key));
  loadsInFlight.set(key, loading);
  return loading;
}
