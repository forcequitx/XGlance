/** Subscript digits by value; a price writes its run of zeros with them. */
const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
/** The currencies the extension's settings offer, each with the symbol its amounts are written with. */
const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', INR: '₹', NGN: '₦', BRL: 'R$', TRY: '₺' } as const;
export type Currency = keyof typeof SYMBOLS;
export const CURRENCIES = Object.keys(SYMBOLS) as Currency[];

export interface Money {
  currency: Currency;
  /** Units of `currency` per US dollar. */
  rate: number;
}

export const USD: Money = { currency: 'USD', rate: 1 };

const subscript = (n: number) => [...String(n)].map((d) => SUBSCRIPT_DIGITS[Number(d)]).join('');

/** Formats a price: compact above 1,000, two decimals above 1, and for tiny prices the run of zeros after the
decimal point as a subscript once it reaches four (0.000052 becomes 0.0₄52). */
export function formatPrice(usd: number | null | undefined, money: Money = USD): string {
  if (usd == null || !Number.isFinite(usd)) return '—';
  const v = usd * money.rate;
  const sym = SYMBOLS[money.currency];
  const a = Math.abs(v);
  /** Compared after rounding to cents, so 999.996 reads $1K, not $1000.00. */
  if (Number(a.toFixed(2)) >= 1000) return sym + new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 }).format(v);
  if (a >= 1) return sym + v.toFixed(2);
  if (a === 0) return `${sym}0`;
  let zeros = Math.floor(-Math.log10(a));
  let scaled = Math.round(a * 10 ** (zeros + 3));
  if (scaled >= 1000) {
    zeros -= 1;
    scaled = Math.round(a * 10 ** (zeros + 3));
  }
  /** A price just under 1 that rounds up to it, such as 0.9997. */
  if (zeros < 0) return `${v < 0 ? '−' : ''}${sym}1.00`;
  const digits = String(scaled).replace(/0+$/, '') || '0';
  const body = zeros >= 4 ? `0.0${subscript(zeros)}${digits}` : `0.${'0'.repeat(zeros)}${digits}`;
  return (v < 0 ? '−' : '') + sym + body;
}

/** A formatted price split around its subscript run of zeros, with the count as plain digits, so a page can draw it in its own
font; null when the price has no such run. */
export function splitZeroCount(price: string): { head: string; zeros: string; tail: string } | null {
  const parts = price.match(/^(.*?0\.0)([₀-₉]+)(.*)$/);
  if (!parts) return null;
  return { head: parts[1]!, zeros: [...parts[2]!].map((digit) => SUBSCRIPT_DIGITS.indexOf(digit)).join(''), tail: parts[3]! };
}

/** Compact money such as $84K or $1.88B. */
export function formatMoney(usd: number | null | undefined, money: Money = USD): string {
  if (usd == null || !Number.isFinite(usd)) return '—';
  const sym = SYMBOLS[money.currency];
  return sym + new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: usd * money.rate >= 1000 ? 2 : 0 }).format(usd * money.rate);
}

/** Compact money in which an amount above zero but under one unit of the currency reads <$1, never $0. */
export function formatNonZeroMoney(usd: number | null | undefined, money: Money = USD): string {
  if (usd != null && usd > 0 && usd * money.rate < 1) return `<${SYMBOLS[money.currency]}1`;
  return formatMoney(usd, money);
}

/** Compact money with a sign and a true minus: +$12K, −$3.4K, $0; under one unit it reads +<$1, never +$0. */
export function formatSignedMoney(usd: number | null | undefined, money: Money = USD): string {
  if (usd == null || !Number.isFinite(usd)) return '—';
  const sign = usd > 0 ? '+' : usd < 0 ? '−' : '';
  return sign + formatNonZeroMoney(Math.abs(usd), money);
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Units of a short token amount, largest first: size, suffix and decimals. */
const AMOUNT_UNITS: Array<[size: number, suffix: string, decimals: number]> = [[1e12, 'T', 2], [1e9, 'B', 2], [1e6, 'M', 2], [1e3, 'K', 1]];

/** A token amount in short form: 958.95M, 35.56T, 7.5K. */
export function formatAmount(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  const i = AMOUNT_UNITS.findIndex(([size]) => Number(n.toFixed(2)) >= size);
  if (i < 0) return n >= 1 ? n.toFixed(2) : n === 0 ? '0' : '<1';
  const [size, suffix, decimals] = AMOUNT_UNITS[i]!;
  const text = (n / size).toFixed(decimals);
  /** 999,999 rounds to 1000.0K, which reads as 1.00M. */
  return Number(text) >= 1000 && i > 0 ? `1.00${AMOUNT_UNITS[i - 1]![1]}` : text + suffix;
}

/** A whole number with thousands separators: 1,015,527. */
export const formatCount = (n: number) => n.toLocaleString('en-US');

/** A whole-number change with its sign and a true minus: +4,665, −5,761, 0. */
export const formatSignedCount = (n: number) => (n === 0 ? '0' : `${n > 0 ? '+' : '−'}${formatCount(Math.abs(n))}`);

/** DEX ids whose written name cannot be rebuilt from the id. */
const DEX_NAMES: Record<string, string> = { pumpswap: 'PumpSwap' };
/** Pool-type abbreviations inside DEX ids, written in capitals. */
const DEX_ACRONYMS = new Set(['amm', 'clmm', 'cpmm', 'dlmm', 'v2', 'v3', 'v4']);

/** A GeckoTerminal DEX id as a name: raydium-clmm becomes Raydium CLMM. */
export function formatDexName(id: string): string {
  return DEX_NAMES[id] ?? id.split('-').map((w) => (DEX_ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}

/** Share of a supply, cut (not rounded) to two decimals so a small holder never reads as larger: 3.59%, <0.01%. */
export function formatShare(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return '—';
  if (pct === 0) return '0%';
  if (pct < 0.01) return '<0.01%';
  /** Rounding to 6 decimals first undoes floating-point error: 0.29 * 100 is 28.999999999999996. */
  return `${Math.floor(Number((pct * 100).toFixed(6))) / 100}%`;
}

/** Date and time in UTC, with the year only outside the current year: Dec 9, 12:37 or Oct 7, 2024, 00:00. `withYear: false`
leaves the year out always, for a list that spans a few weeks in time order. */
export function formatUtcTime(unixSeconds: number, { withYear = true } = {}): string {
  const d = new Date(unixSeconds * 1000);
  const otherYear = withYear && d.getUTCFullYear() !== new Date().getUTCFullYear();
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', ...(otherYear ? { year: 'numeric' } : {}), hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
}

/** Signed percent with a true minus sign: +312%, −81.7%; a change under 0.05% reads 0%. */
export function formatPercent(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return '—';
  const a = Math.abs(pct);
  if (a < 0.05) return '0%';
  const body = a >= 1000 ? new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(a) : a >= 100 ? a.toFixed(0) : a.toFixed(1);
  return (pct > 0 ? '+' : pct < 0 ? '−' : '') + body + '%';
}

/** Percent change from one price to another; null when either is missing or zero. */
export const percentChange = (from: number | null | undefined, to: number | null | undefined) => (from && to ? (to / from - 1) * 100 : null);

/** Short time elapsed since a moment: 45s, 12m, 3h, 5d, 7w. */
export function formatElapsed(unixSeconds: number): string {
  const s = Math.max(0, Date.now() / 1000 - unixSeconds);
  if (s < 60) return `${Math.floor(s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 14) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / (86400 * 7))}w`;
}

/** Duration between two times in words: "4 minutes", "2 hours", "9 days". */
export function formatDuration(fromSeconds: number, toSeconds: number): string {
  const seconds = Math.max(0, toSeconds - fromSeconds);
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.round(seconds / 3600);
  const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? '' : 's'}`;
  if (minutes < 60) return unit(minutes, 'minute');
  if (hours < 24) return unit(hours, 'hour');
  return unit(Math.round(seconds / 86400), 'day');
}

/** An address cut to its first and last four characters: 7jHG…k3Qx. */
export const formatShortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;
