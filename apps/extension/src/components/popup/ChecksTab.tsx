import type { TokenCheck } from '@xglance/shared/api';
import { percentChange, type Money } from '@xglance/shared/format';
import { useRef, useState } from 'preact/hooks';

import { Icon, type IconName } from '@/components/Icon';
import { TokenCheckFull } from '@/components/token-check/TokenCheckFull';
import { hasBadLiquidity } from '@/lib/liquidity';
import type { SeenCheck } from '@/lib/storage';
import { priceMove } from '@/lib/tone';
import { isCopy } from '@/lib/verdict';

import { CheckRow } from './CheckRow';

type Filter = 'all' | 'copies' | 'bad-liquidity' | 'up';
const FILTERS: Array<{ key: Filter; label: string; icon: IconName; matches: (check: TokenCheck) => boolean }> = [
  { key: 'all', label: 'All', icon: 'list', matches: () => true },
  { key: 'copies', label: 'Copies', icon: 'alert', matches: isCopy },
  { key: 'bad-liquidity', label: 'Fake or empty', icon: 'dropSlash', matches: hasBadLiquidity },
  { key: 'up', label: 'Up', icon: 'trendUp', matches: (check) => priceMove(percentChange(check.price.atPost, check.price.now)) === 'up' },
];

/** Every token check kept on this device, filterable; a row opens the full check in its place. */
export function ChecksTab({ history, money }: { history: SeenCheck[]; money: Money }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);
  /** The row whose check was just closed, so its Open button takes focus back. */
  const refocusKey = useRef<string | null>(null);
  const { matches } = FILTERS.find(({ key }) => key === filter)!;
  const shown = history.filter((entry) => matches(entry.check));
  return (
    <div class="stack-y">
      <div class="chips" role="group" aria-label="Filter token checks">
        {FILTERS.map((option) => (
          <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => setFilter(option.key)}>
            <Icon name={option.icon} size={14} />
            {option.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div class="list-empty">
          <Icon name="list" size={22} />
          No token checks here yet. They appear as you scroll X.
        </div>
      ) : (
        <ul class="check-list">
          {shown.map((entry) => (
            <li key={entry.key} class={openKey === entry.key ? 'open' : ''}>
              {openKey === entry.key ? (
                <TokenCheckFull
                  check={entry.check}
                  money={money}
                  focusToggle
                  onClose={() => {
                    refocusKey.current = entry.key;
                    setOpenKey(null);
                  }}
                />
              ) : (
                <div class="row-wrap">
                  <CheckRow check={entry.check} />
                  <button
                    ref={(el) => {
                      if (el && refocusKey.current === entry.key) {
                        el.focus();
                        refocusKey.current = null;
                      }
                    }}
                    type="button"
                    class="row-open"
                    onClick={() => setOpenKey(entry.key)}
                    aria-label={`Open the token check for $${entry.check.token.symbol}`}
                  >
                    Open
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
