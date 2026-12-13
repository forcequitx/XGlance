import type { Verdict } from '@xglance/shared/api';
import { VERDICT } from '@xglance/shared/verdict';

import { Icon } from './Icon';

/** Whether a token is the one CoinGecko lists under its ticker, as a chip in the verdict's tone. */
export function VerdictChip({ verdict }: { verdict: Verdict }) {
  const shown = VERDICT[verdict];
  return (
    <span class={`chip tone-${shown.tone}`} title={shown.title}>
      <Icon name={shown.icon} size={12} />
      {shown.label}
    </span>
  );
}
