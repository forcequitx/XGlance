import type { HolderSpread, LiquidityFacts, TokenCheck, TokenCheckError, TokenCheckRequestItem, TokenFacts, TopHolder } from '@xglance/shared/api';
import { postIdToUnixSeconds } from '@xglance/shared/x-post';

import type { CoinGecko } from '../coingecko/client.ts';
import { poolsByAddress, tokenData, tokenInfo, topHolders, type PoolList, type TokenData, type TokenInfo } from '../coingecko/onchain.ts';
import { parseFlag, parseNumber } from '../coingecko/parse.ts';
import { OverLimitError } from '../limits.ts';
import { MINUTE_S, parseUnixSeconds } from '../time.ts';
import { liquidityFacts, withPoolDetails } from './liquidity.ts';
import { tokenOrigin } from './origin.ts';
import { priceAt, priceFacts } from './price.ts';

/** A post ID may be this far ahead of the server clock, as clocks differ a little; its time is then cut to the present. */
const CLOCK_SKEW_S = 5 * MINUTE_S;

function holderSpread(info: TokenInfo | null): HolderSpread | null {
  const distribution = info?.data.attributes.holders?.distribution_percentage;
  const top10 = parseNumber(distribution?.top_10);
  if (!distribution || top10 === null) return null;
  return { top10, ranks11to20: parseNumber(distribution['11_20']) ?? 0, ranks21to40: parseNumber(distribution['21_40']) ?? 0, rest: parseNumber(distribution.rest) ?? 0 };
}

function tokenFacts(data: TokenData, info: TokenInfo | null): TokenFacts {
  const token = data.data.attributes;
  const details = info?.data.attributes;
  const launchpad = token.launchpad_details;
  return {
    mint: token.address,
    symbol: token.symbol,
    image: details?.image_url ?? token.image_url ?? null,
    mintAuthority: parseFlag(details?.mint_authority),
    freezeAuthority: parseFlag(details?.freeze_authority),
    honeypot: parseFlag(details?.is_honeypot),
    devHoldingPct: parseNumber(details?.developer_holding_percentage),
    gtScore: parseNumber(details?.gt_score),
    supply: parseNumber(token.normalized_total_supply),
    holders: details?.holders?.count ?? null,
    spread: holderSpread(info),
    launchCurveEndedAt: launchpad?.completed === true ? parseUnixSeconds(launchpad.completed_at) : null,
    creator: details?.developer_address || null,
  };
}

/** The 10 largest holders; null when CoinGecko's beta holder list fails, so the rest of the check still loads. A used-up
limit is not such a failure: it is thrown, so the caller is told to wait instead of keeping a check without holders. */
async function largestHolders(cg: CoinGecko, mint: string): Promise<TopHolder[] | null> {
  const res = await topHolders(cg, mint).catch((e: unknown) => {
    if (e instanceof OverLimitError) throw e;
    return null;
  });
  const list = res?.data.attributes.holders;
  if (!list) return null;
  return list.map((h) => ({ address: h.address, label: h.label, pct: parseNumber(h.percentage) ?? 0, amount: parseNumber(h.amount) ?? 0 }));
}

/** Every top pool's locked liquidity, launch-curve state and buy and sell volume, in one call; null when there are no pools or the
call fails, so the rest of the check still loads. A used-up limit is thrown, as for the holder list. */
async function poolDetails(cg: CoinGecko, liquidity: LiquidityFacts | null): Promise<PoolList | null> {
  if (!liquidity?.pools.length) return null;
  return poolsByAddress(cg, liquidity.pools.map((pool) => pool.address)).catch((e: unknown) => {
    if (e instanceof OverLimitError) throw e;
    return null;
  });
}

/** Checks one token address named in one post. The post time comes from the post ID, never from the client. */
export async function buildTokenCheck(cg: CoinGecko, { postId, handle, mint }: TokenCheckRequestItem, now: number): Promise<{ check: TokenCheck } | { error: TokenCheckError }> {
  const createdAt = postIdToUnixSeconds(postId);
  if (createdAt === null || createdAt > now + CLOCK_SKEW_S) return { error: 'invalid-post-id' };
  const postedAt = Math.min(createdAt, now);

  /** Needs only the mint and the post time, so it runs alongside the token lookups; a failure surfaces where it is awaited. */
  const postPrice = priceAt(cg, mint, postedAt);
  postPrice.catch(() => undefined);
  const [data, info, holders] = await Promise.all([tokenData(cg, mint), tokenInfo(cg, mint), largestHolders(cg, mint)]);
  if (!data) return { error: 'token-not-found' };
  const token = tokenFacts(data, info);
  const liquidity = liquidityFacts(data, mint);
  const nowUsd = parseNumber(data.data.attributes.price_usd);
  const coingeckoId = info?.data.attributes.coingecko_coin_id ?? data.data.attributes.coingecko_coin_id;
  const poolTimes = (liquidity?.pools ?? []).map((pool) => pool.createdAt).filter((time) => time !== null);
  const firstPoolAt = poolTimes.length ? Math.min(...poolTimes) : null;

  const [origin, price, pools] = await Promise.all([
    tokenOrigin(cg, { mint, symbol: token.symbol, name: data.data.attributes.name, coingeckoId, firstPoolAt }),
    priceFacts(cg, mint, postedAt, now, liquidity?.mainPool?.address ?? null, nowUsd, postPrice),
    poolDetails(cg, liquidity),
  ]);

  return { check: { postId, handle, postedAt, token, origin, price, liquidity: liquidity && withPoolDetails(liquidity, pools), topHolders: holders, checkedAt: now } };
}
