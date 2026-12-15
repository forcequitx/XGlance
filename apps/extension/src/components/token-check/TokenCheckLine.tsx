import type { TokenCheck } from '@xglance/shared/api';
import { BRAND } from '@xglance/shared/brand';
import { percentChange } from '@xglance/shared/format';
import { useEffect, useRef } from 'preact/hooks';

import { Delta } from '@/components/Delta';
import { Icon } from '@/components/Icon';
import { TokenMark } from '@/components/TokenMark';
import { VerdictMark } from '@/components/Verdict';
import { priceMove } from '@/lib/tone';
import { listWarnings } from '@/lib/verdict';

/** The token check in one line: token, verdict, the heaviest warning, the change since the post, and a button to open it, which
takes focus when `focusToggle` is set. */
export function TokenCheckLine({ check, onOpen, focusToggle }: { check: TokenCheck; onOpen: () => void; focusToggle: boolean }) {
  const pct = percentChange(check.price.atPost, check.price.now);
  const warnings = listWarnings(check);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusToggle) button.current?.focus();
  }, []);
  return (
    <div class="xg-line" data-move={priceMove(pct)}>
      <TokenMark check={check} size={20} />
      <b class="symbol" title={`$${check.token.symbol}`}>${check.token.symbol}</b>
      <VerdictMark check={check} />
      {warnings[0] && (
        <span class="xg-warning" title={warnings.map((w) => w.label).join(' · ')}>
          <Icon name={warnings[0].icon} size={13} />
          {warnings[0].label}
          {warnings.length > 1 && (
            <>
              <span aria-hidden="true"> +{warnings.length - 1}</span>
              <span class="xg-sr-only">, also {warnings.slice(1).map((w) => w.label).join(', ')}</span>
            </>
          )}
        </span>
      )}
      {check.price.atPost === null ? (
        <span class="xg-since">No trade before the post</span>
      ) : (
        <>
          <Delta pct={pct} />
          <span class="xg-since">since post</span>
        </>
      )}
      <span class="xg-line-end">
        {/** CoinGecko's attribution guide asks for a visible credit next to its data; this is one of its text forms. */}
        <a class="xg-line-source" href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">
          Source: CoinGecko
        </a>
        <button ref={button} type="button" class="xg-toggle" onClick={onOpen} aria-expanded="false" aria-label={`Open the ${BRAND} token check for $${check.token.symbol}`} title="Show details">
          <Icon name="chevronDown" size={16} />
        </button>
      </span>
    </div>
  );
}
