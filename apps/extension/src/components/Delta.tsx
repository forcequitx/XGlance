import { formatPercent } from '@xglance/shared/format';

import { priceMove } from '@/lib/tone';

import { Icon } from './Icon';

/** Signed change with an arrow, a sign and a colour, never colour alone; `size` is the font size, and the arrow follows it. */
export function Delta({ pct, size }: { pct: number | null; size?: number }) {
  const tone = priceMove(pct);
  return (
    <span class={`delta ${tone}`} style={size ? { fontSize: `${size}px` } : undefined}>
      {tone !== 'flat' && <Icon name={tone === 'up' ? 'up' : 'down'} />}
      {formatPercent(pct)}
    </span>
  );
}
