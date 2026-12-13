/** A number from a CoinGecko field, which often arrives as a string; null when the field is missing, empty or not a number. */
export function parseNumber(value: string | number | null | undefined): number | null {
  const n = Number(value);
  return value != null && value !== '' && Number.isFinite(n) ? n : null;
}

/** CoinGecko flags arrive as "yes" or "no" strings, or for some fields as booleans; anything else is unknown. */
export function parseFlag(value: boolean | string | null | undefined): boolean | null {
  return value === true || value === 'yes' ? true : value === false || value === 'no' ? false : null;
}
