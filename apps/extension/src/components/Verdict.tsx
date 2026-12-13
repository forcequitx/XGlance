import type { TokenCheck } from '@xglance/shared/api';
import { VERDICT } from '@xglance/shared/verdict';

import { Icon } from './Icon';

/** The verdict as a chip: its icon and short label on a faint tint of its colour. */
export function VerdictChip({ check }: { check: TokenCheck }) {
  const verdict = VERDICT[check.origin.verdict];
  return (
    <span class={`verdict-chip ${verdict.tone}`}>
      <Icon name={verdict.icon} size={12} />
      {verdict.label}
    </span>
  );
}

/** The verdict as an icon alone, in its colour and named for screen readers. */
export function VerdictMark({ check }: { check: TokenCheck }) {
  const verdict = VERDICT[check.origin.verdict];
  return (
    <span class={`xg-verdict-mark t-${verdict.tone}`} title={verdict.title}>
      <Icon name={verdict.icon} size={16} label={verdict.title} />
    </span>
  );
}
