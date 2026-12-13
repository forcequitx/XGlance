import { HOLDER_RANGES, type HolderHistory } from '@xglance/shared/api';
import { formatCount } from '@xglance/shared/format';

import { holderChange, RANGE_LABELS } from '@/lib/holders';

/** The holder count on top, then a cell per timeframe whose colour strength follows the size of the change, in one container. */
export function HolderChanges({ history }: { history: HolderHistory }) {
  const tiles = HOLDER_RANGES.map((range) => {
    const points = history.changes[range];
    return { range, label: RANGE_LABELS[range], change: points ? holderChange(points) : null };
  });
  const largest = Math.max(1, ...tiles.map((tile) => (tile.change ? Math.abs(tile.change.value) : 0)));
  return (
    <div class="xg-box xg-holder-counts">
      <div class="xg-holder-total">
        <span>Holders now</span>
        <b>{formatCount(history.latest[1])}</b>
      </div>
      {tiles.map((tile) => (
        <div key={tile.range} class={`xg-holder-tile ${tile.change?.tone ?? ''}`} style={{ '--tint': `${tile.change ? 12 + (Math.abs(tile.change.value) / largest) * 48 : 0}%` }}>
          <div class="xg-holder-tile-top">
            <small>{tile.change?.pct ?? ''}</small>
            <span class="xg-tag">{tile.label}</span>
          </div>
          {tile.change ? <b>{tile.change.text}</b> : <b class="na">Not enough history</b>}
        </div>
      ))}
    </div>
  );
}
