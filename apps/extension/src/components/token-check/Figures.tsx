import type { ComponentChildren } from 'preact';

import { Icon, type IconName } from '@/components/Icon';

export interface Figure {
  label: string;
  value: ComponentChildren;
  /** A `t-*` tone class for the value. */
  tone?: string;
  sub?: ComponentChildren;
  icon?: IconName;
  /** Extra classes and custom properties of the cell, such as a holder timeframe's tint. */
  cls?: string;
  style?: Record<string, string | number>;
  /** The value as text when it is one number that must stay on one line: its font then shrinks to the cell's width. */
  fit?: string;
}

/** Column spans on a 12-unit grid for `n` cells in `cols` columns; the leftover of an uneven count shares its row equally. */
const spans = (n: number, cols: number) => Array.from({ length: n }, (_, i) => (n % cols && i >= n - (n % cols) ? 12 / (n % cols) : 12 / cols));

/** Figures as cells in one grid: 1 spans, 2 halves, 3 thirds, 4 quarters, more in threes; on a narrow card two by two. Every cell
takes the set's rows (label, value and, when any figure has one, the line under it) through subgrid, so labels, values and lines
share one top across a row however they wrap. `large` sets the bigger values. */
export function Figures({ figures, large = false }: { figures: Figure[]; large?: boolean }) {
  const n = figures.length;
  const wide = spans(n, n <= 4 ? n : 3);
  const narrow = spans(n, n === 1 ? 1 : 2);
  const hasSub = figures.some((f) => f.sub != null);
  return (
    <div class={`xg-figs ${large ? 'large' : ''}`} style={{ '--rows': hasSub ? 3 : 2 }}>
      {figures.map((f, i) => (
        <div key={f.label} class={`xg-fig ${f.cls ?? ''}`} style={{ '--sw': wide[i], '--sn': narrow[i], ...f.style }}>
          <span class="lab">
            {f.icon && <Icon name={f.icon} size={14} />}
            <span>{f.label}</span>
          </span>
          {f.fit ? (
            <b class={`val fit ${f.tone ?? ''}`} style={{ '--n': f.fit.length }}>
              <span>{f.value}</span>
            </b>
          ) : (
            <b class={`val ${f.tone ?? ''}`}>{f.value}</b>
          )}
          {hasSub && <span class="sub">{f.sub}</span>}
        </div>
      ))}
    </div>
  );
}
