/** Colour roles the UI paints values in, matching the `t-*` classes in tokens.css. */
export type Tone = 'up' | 'down' | 'warn' | 'flat';

/** The direction of a signed value. */
export const toneOf = (value: number): Tone => (value > 0 ? 'up' : value < 0 ? 'down' : 'flat');

/** Which way a price moved since the post, as a percent change: flat when it is unknown or under 0.05%, which formatPercent shows
as 0%. */
export const priceMove = (pct: number | null): Tone => (pct === null || Math.abs(pct) < 0.05 ? 'flat' : toneOf(pct));

/** The tone class of a signed amount: up above zero, down below it, none for zero or a missing value. */
export const signClass = (value: number | null) => (value ? `t-${toneOf(value)}` : '');
