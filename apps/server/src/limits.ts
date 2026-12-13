import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible';

import {
  COINGECKO_CALLS_PER_DAY,
  COINGECKO_CALLS_PER_MINUTE,
  COINGECKO_CALLS_PER_NETWORK_PER_DAY,
  COINGECKO_CALLS_PER_NETWORK_PER_MINUTE,
  COINGECKO_CALLS_PER_PASS_PER_DAY,
  COINGECKO_CALLS_PER_PASS_PER_MINUTE,
  MAX_PUZZLE_DIFFICULTY,
  PUZZLES_PER_DIFFICULTY_STEP,
  PUZZLES_PER_NETWORK_PER_MINUTE,
  REQUESTS_PER_NETWORK_PER_MINUTE,
  REQUESTS_PER_PASS_PER_MINUTE,
  SAVES_PER_DAY,
  SAVES_PER_NETWORK_PER_DAY,
  SAVES_PER_PASS_PER_DAY,
} from './config.ts';
import { DAY_S, HOUR_S, MINUTE_S, nowSeconds } from './time.ts';

/** A limit was reached. `rate-limited` is the caller's own limit; `upstream-busy` is one shared by everyone: the CoinGecko plan,
or the day's saves. */
export class OverLimitError extends Error {
  readonly code: 'rate-limited' | 'upstream-busy';
  readonly retryAfter: number;

  constructor(code: 'rate-limited' | 'upstream-busy', retryAfter: number) {
    super(code === 'rate-limited' ? 'caller limit reached' : 'shared limit reached');
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/** The key an address is limited by: an IPv4 address itself, or the /64 network of an IPv6 one, since one connection can use
any address in its /64. An IPv4 address written in IPv6 form (`::ffff:1.2.3.4`) counts as the IPv4 address. */
export function networkKey(ip: string): string {
  const address = ip.toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  if (!address.includes(':')) return address;
  const [head = '', tail] = address.split('::');
  const start = head.split(':').filter(Boolean);
  const end = tail?.split(':').filter(Boolean) ?? [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return groups.slice(0, 4).join(':');
}

const perMinute = (points: number) => new RateLimiterMemory({ points, duration: MINUTE_S });

/** Counts one point for each limiter and key in turn. When one refuses, every point counted for this call is given back, so a
refused call uses up nothing; returns the seconds until that limit lets the key through again, or 0 when all counted. */
async function consume(...steps: Array<[RateLimiterMemory, string]>): Promise<number> {
  for (const [i, [limiter, key]] of steps.entries()) {
    try {
      await limiter.consume(key);
    } catch (e) {
      if (!(e instanceof RateLimiterRes)) throw e;
      /** A refused consume has still added its point, so the limiter that refused is given its point back too. */
      await Promise.all(steps.slice(0, i + 1).map(([counted, countedKey]) => counted.reward(countedKey, 1)));
      return Math.max(1, Math.ceil(e.msBeforeNext / 1000));
    }
  }
  return 0;
}

/** Seconds until the next midnight UTC, when every daily limit starts again. */
const untilMidnightUtc = () => DAY_S - (nowSeconds() % DAY_S);

/** A daily limit's key for today: keyed by the UTC date, so each day's count starts again at midnight UTC. */
const today = (key: string) => `${new Date().toISOString().slice(0, 10)}:${key}`;

/** Every limit the API enforces, kept in this process's memory: per pass, per network, and for the CoinGecko plan and the saves as a whole.
Each limit counts in fixed windows that start at a key's first point; daily keys hold the UTC date, so they start again at midnight
UTC. */
export class Limits {
  private readonly passRequests = perMinute(REQUESTS_PER_PASS_PER_MINUTE);
  private readonly networkRequests = perMinute(REQUESTS_PER_NETWORK_PER_MINUTE);
  private readonly passCalls = perMinute(COINGECKO_CALLS_PER_PASS_PER_MINUTE);
  private readonly networkCalls = perMinute(COINGECKO_CALLS_PER_NETWORK_PER_MINUTE);
  private readonly passDailyCalls = new RateLimiterMemory({ points: COINGECKO_CALLS_PER_PASS_PER_DAY, duration: DAY_S });
  private readonly networkDailyCalls = new RateLimiterMemory({ points: COINGECKO_CALLS_PER_NETWORK_PER_DAY, duration: DAY_S });
  private readonly planCalls = perMinute(COINGECKO_CALLS_PER_MINUTE);
  private readonly planDailyCalls = new RateLimiterMemory({ points: COINGECKO_CALLS_PER_DAY, duration: DAY_S });
  private readonly networkPuzzles = perMinute(PUZZLES_PER_NETWORK_PER_MINUTE);
  /** Puzzles each network asked for in its current hour; it only sets their difficulty and never refuses one. */
  private readonly recentPuzzles = new RateLimiterMemory({ points: Number.MAX_SAFE_INTEGER, duration: HOUR_S });
  private readonly passDailySaves = new RateLimiterMemory({ points: SAVES_PER_PASS_PER_DAY, duration: DAY_S });
  private readonly networkDailySaves = new RateLimiterMemory({ points: SAVES_PER_NETWORK_PER_DAY, duration: DAY_S });
  private readonly dailySaves = new RateLimiterMemory({ points: SAVES_PER_DAY, duration: DAY_S });

  /** Counts one request with a pass; throws OverLimitError when the pass, then its network, has used up its requests. */
  async request(passId: string, network: string): Promise<void> {
    const seconds = await consume([this.passRequests, passId], [this.networkRequests, network]);
    if (seconds) throw new OverLimitError('rate-limited', seconds);
  }

  /** Counts one request without a valid pass against its network alone. */
  async requestWithoutPass(network: string): Promise<void> {
    const seconds = await consume([this.networkRequests, network]);
    if (seconds) throw new OverLimitError('rate-limited', seconds);
  }

  /** Counts one CoinGecko call for a caller, per minute and per day, and for the plan; throws OverLimitError when any is used
  up, and then counts nothing. */
  async coinGeckoCall(passId: string, network: string): Promise<void> {
    const callerSeconds = await consume([this.passCalls, passId], [this.networkCalls, network]);
    if (callerSeconds) throw new OverLimitError('rate-limited', callerSeconds);
    const giveBackMinute = () => Promise.all([this.passCalls.reward(passId, 1), this.networkCalls.reward(network, 1)]);
    if (await consume([this.passDailyCalls, today(passId)], [this.networkDailyCalls, today(network)])) {
      await giveBackMinute();
      throw new OverLimitError('rate-limited', untilMidnightUtc());
    }
    const planSeconds = await this.chargePlan();
    if (!planSeconds) return;
    await Promise.all([giveBackMinute(), this.passDailyCalls.reward(today(passId), 1), this.networkDailyCalls.reward(today(network), 1)]);
    throw new OverLimitError('upstream-busy', planSeconds);
  }

  /** Counts one CoinGecko call against the plan alone, as a retry does; returns 0 when counted, else the seconds until the
  plan's minute, or its day, has room again. */
  async chargePlan(): Promise<number> {
    const minute = await consume([this.planCalls, 'plan']);
    if (minute) return minute;
    if (!(await consume([this.planDailyCalls, today('plan')]))) return 0;
    await this.planCalls.reward('plan', 1);
    return untilMidnightUtc();
  }

  /** Counts one new save for a pass, its network and everyone; throws OverLimitError when one of them has used up its day. The
  shared day is the devnet key's budget, so running out of it is `upstream-busy`. */
  async save(passId: string, network: string): Promise<void> {
    if (await consume([this.passDailySaves, today(passId)], [this.networkDailySaves, today(network)])) throw new OverLimitError('rate-limited', untilMidnightUtc());
    if (!(await consume([this.dailySaves, today('all')]))) return;
    await Promise.all([this.passDailySaves.reward(today(passId), 1), this.networkDailySaves.reward(today(network), 1)]);
    throw new OverLimitError('upstream-busy', untilMidnightUtc());
  }

  /** Gives back a counted save that stored nothing, such as one for a deleted post. */
  async giveBackSave(passId: string, network: string): Promise<void> {
    await Promise.all([this.passDailySaves.reward(today(passId), 1), this.networkDailySaves.reward(today(network), 1), this.dailySaves.reward(today('all'), 1)]);
  }

  /** Counts one puzzle for a network and returns how much harder than the base its puzzle is: doubled for each
  PUZZLES_PER_DIFFICULTY_STEP puzzles in the network's current hour, up to MAX_PUZZLE_DIFFICULTY. Throws OverLimitError past
  the minute's limit. */
  async puzzle(network: string): Promise<number> {
    const seconds = await consume([this.networkPuzzles, network]);
    if (seconds) throw new OverLimitError('rate-limited', seconds);
    const { consumedPoints } = await this.recentPuzzles.consume(network);
    return Math.min(MAX_PUZZLE_DIFFICULTY, 2 ** Math.floor((consumedPoints - 1) / PUZZLES_PER_DIFFICULTY_STEP));
  }
}
