import { formatPercent } from '@xglance/shared/format';

import { priceMove } from '@/lib/tone';

import { Icon } from './Icon';

/** Signed change with an arrow, a sign and a colour, never colour alone. */
export function Delta({ pct, size }: { pct: number | null; size?: number }) {
  const tone = priceMove(pct);
  return (
    <span class={`delta ${tone}`} style={size ? { fontSize: `${size}px` } : undefined}>
      {tone !== 'flat' && <Icon name={tone === 'up' ? 'up' : 'down'} size={size ?? 13} />}
      {formatPercent(pct)}
    </span>
  );
}
