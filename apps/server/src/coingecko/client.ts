import type { Config } from '../config.ts';
import { OverLimitError, type Limits } from '../limits.ts';
import { MINUTE_S } from '../time.ts';

const TIMEOUT_MS = 8000;
const RETRY_DELAY_MS = 600;
/** A call this slow is logged with its path, so an endpoint that nears the timeout shows before it fails. */
const SLOW_MS = 3000;
/** Answers kept in memory at once, and their total length as JSON text in characters; the oldest goes first. One answer can be
a list of 1,000 candles, so the length limit is the one that usually applies; the parsed answers take a few times that in the
384 MB heap. */
const MAX_CACHED_ANSWERS = 5000;
const MAX_CACHED_CHARS = 48 * 1024 * 1024;
/** A 404 is kept only briefly, so a token CoinGecko adds is found soon after. */
const NOT_FOUND_TTL_S = 2 * MINUTE_S;

/** A CoinGecko answer other than success or 404, or none at all (status 0); `code` is the API error it maps to, busy for a 429. */
export class UpstreamError extends Error {
  readonly code: 'upstream-busy' | 'upstream-unavailable';

  constructor(status: number) {
    super(status ? `CoinGecko answered ${status}` : 'CoinGecko did not answer');
    this.code = status === 429 ? 'upstream-busy' : 'upstream-unavailable';
  }
}

/** Counts one CoinGecko call against the caller's limits; throws OverLimitError when one is used up. */
type Charge = () => Promise<void>;

/** The server's one shared CoinGecko client: answers cached in memory and lookups already running are shared by every caller.
The key is only ever a request header and is never logged. */
export class CoinGeckoSource {
  private readonly config: Pick<Config, 'coinGeckoBaseUrl' | 'coinGeckoKeyHeader' | 'coinGeckoKey'>;
  private readonly limits: Limits;
  private readonly cache = new Map<string, { expires: number; value: unknown; chars: number }>();
  private cachedChars = 0;
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(config: Pick<Config, 'coinGeckoBaseUrl' | 'coinGeckoKeyHeader' | 'coinGeckoKey'>, limits: Limits) {
    this.config = config;
    this.limits = limits;
  }

  /** Fetches a path such as `/search?query=x` as JSON, cached for `ttl` seconds; a 404 resolves to null. Only a lookup that
  reaches CoinGecko is charged, once, to the caller that starts it; callers asking for the same path meanwhile share it. */
  async get<T>(path: string, ttl: number, charge: Charge): Promise<T | null> {
    const hit = this.cache.get(path);
    if (hit && hit.expires > Date.now()) return hit.value as T | null;
    const running = this.inflight.get(path) as Promise<T | null> | undefined;
    /** The caller that started a shared lookup may be over its own limit; another caller then asks with its own charge. */
    if (running) return running.catch((e: unknown) => (e instanceof OverLimitError && e.code === 'rate-limited' ? this.get<T>(path, ttl, charge) : Promise.reject(e)));
    const load = charge()
      .then(() => this.fetchJson<T>(path))
      .then(({ value, chars }) => {
        this.remember(path, value, chars, Date.now() + (value === null ? NOT_FOUND_TTL_S : ttl) * 1000);
        return value;
      })
      .finally(() => this.inflight.delete(path));
    this.inflight.set(path, load);
    return load;
  }

  private forget(path: string): void {
    const entry = this.cache.get(path);
    if (!entry) return;
    this.cachedChars -= entry.chars;
    this.cache.delete(path);
  }

  private remember(path: string, value: unknown, chars: number, expires: number): void {
    this.forget(path);
    while (this.cache.size && (this.cache.size >= MAX_CACHED_ANSWERS || this.cachedChars + chars > MAX_CACHED_CHARS)) this.forget(this.cache.keys().next().value!);
    this.cache.set(path, { expires, value, chars });
    this.cachedChars += chars;
  }

  /** Asks CoinGecko, once more after RETRY_DELAY_MS on a 429 or 5xx while the plan's shared limits allow another call. Returns
  the answer and its length as JSON text. */
  private async fetchJson<T>(path: string): Promise<{ value: T | null; chars: number }> {
    const endpoint = path.split('?')[0];
    for (let attempt = 1; ; attempt++) {
      const started = Date.now();
      let res: Response;
      let text: string | null = null;
      try {
        /** A redirect is refused, not followed, so the key header never goes to another address. */
        res = await fetch(`${this.config.coinGeckoBaseUrl}${path}`, {
          headers: { accept: 'application/json', [this.config.coinGeckoKeyHeader]: this.config.coinGeckoKey },
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (res.ok) text = await res.text();
      } catch (e) {
        console.warn(`coingecko no answer ${endpoint} after ${Date.now() - started} ms (${e instanceof Error ? e.name : 'error'})`);
        throw new UpstreamError(0);
      }
      const took = Date.now() - started;
      if (took >= SLOW_MS) console.warn(`coingecko slow ${took} ms ${endpoint}`);
      if (text !== null) return { value: JSON.parse(text) as T, chars: text.length };
      if (res.status === 404) {
        /** An unread body would hold its pooled connection until garbage collection. */
        await res.body?.cancel();
        return { value: null, chars: 0 };
      }
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= 2 || (await this.limits.chargePlan())) {
        /** CoinGecko's error text says which parameter it refused; it is cut short and quoted to stay on one line. */
        const reason = JSON.stringify((await res.text().catch(() => '')).slice(0, 160));
        console.warn(`coingecko ${res.status} ${endpoint} ${reason}`);
        throw new UpstreamError(res.status);
      }
      await res.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

/** CoinGecko access for one incoming request: shared answers, with each new lookup charged to that request's caller. */
export class CoinGecko {
  private readonly source: CoinGeckoSource;
  private readonly charge: Charge;

  constructor(source: CoinGeckoSource, charge: Charge) {
    this.source = source;
    this.charge = charge;
  }

  get<T>(path: string, ttl: number): Promise<T | null> {
    return this.source.get<T>(path, ttl, this.charge);
  }
}
