import type { TokenCheck, TokenCheckError } from '@xglance/shared/api';
import { BRAND } from '@xglance/shared/brand';
import type { Money } from '@xglance/shared/format';
import { useRef, useState } from 'preact/hooks';

import { Logo } from '@/components/Logo';

import { TokenCheckFull } from './TokenCheckFull';
import { TokenCheckLine } from './TokenCheckLine';

export type CardState = { status: 'loading'; mint: string } | { status: 'error'; mint: string; error: TokenCheckError } | { status: 'ready'; mint: string; check: TokenCheck };

/** The token check under one post for one token: a single line that opens into the full check. */
export function TokenCheckCard({ state, money, startOpen }: { state: CardState; money: Money; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  /** Set once the reader has opened or closed the check, so the button of the new form takes focus. */
  const toggled = useRef(false);
  const toggle = (next: boolean) => {
    toggled.current = true;
    setOpen(next);
  };
  if (state.status === 'loading') {
    return (
      <div class="xg-status loading" aria-busy="true">
        <svg class="xg-trace" aria-hidden="true">
          <rect pathLength="100" />
        </svg>
        <Logo small />
        <span class="xg-status-text">{BRAND} is checking this token…</span>
      </div>
    );
  }
  if (state.status === 'error') {
    /** An address CoinGecko does not know is often a wallet, so nothing shows under the post. */
    if (state.error === 'token-not-found') return null;
    return (
      <div class="xg-status">
        <Logo small />
        <span class="xg-status-text">{state.error === 'upstream-busy' ? 'Too busy to check this token right now.' : 'Could not check this token right now.'}</span>
      </div>
    );
  }
  return open ? <TokenCheckFull check={state.check} money={money} onClose={() => toggle(false)} focusToggle={toggled.current} /> : <TokenCheckLine check={state.check} onOpen={() => toggle(true)} focusToggle={toggled.current} />;
}
