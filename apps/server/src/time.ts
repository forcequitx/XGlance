export const MINUTE_S = 60;
export const HOUR_S = 3600;
export const DAY_S = 86400;

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Unix seconds of an ISO time, or null when it is missing or not a time. */
export function parseUnixSeconds(iso: string | null | undefined): number | null {
  const seconds = Date.parse(iso ?? '') / 1000;
  return Number.isFinite(seconds) ? seconds : null;
}
