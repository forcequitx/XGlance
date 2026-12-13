import { formatShortAddress } from '@xglance/shared/format';
import { useEffect, useState } from 'preact/hooks';

import { Icon } from '@/components/Icon';

/** How long the tick, or the warning when copying failed, replaces the copy icon. */
const CONFIRM_MS = 1400;

const STATE_ICON = { idle: 'copy', copied: 'check', failed: 'alert' } as const;

/** A shortened address that copies the full address on click; its icon turns into a tick to confirm. `label` names what it is. */
export function CopyAddress({ address, label }: { address: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [state]);
  const copy = () => {
    navigator.clipboard.writeText(address).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };
  return (
    <button type="button" class={`xg-copy ${state}`} onClick={copy} title={`Copy ${label}: ${address}`} aria-label={state === 'copied' ? `${label} copied` : state === 'failed' ? `Could not copy the ${label}` : `Copy ${label} ${address}`}>
      {formatShortAddress(address)}
      <Icon name={STATE_ICON[state]} size={12} />
    </button>
  );
}
