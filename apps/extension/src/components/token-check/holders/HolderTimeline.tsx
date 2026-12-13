import { HOLDER_RANGES, type HolderHistory, type HolderRange } from '@xglance/shared/api';
import { formatCount, formatSignedCount, formatUtcTime } from '@xglance/shared/format';
import { useState } from 'preact/hooks';

import { EmptyState } from '@/components/token-check/EmptyState';
import { holderChange, missingHistoryReason, RANGE_LABELS, timeSlices } from '@/lib/holders';
import { signClass } from '@/lib/tone';

/** Table rows: the first snapshot, then the count at the end of 6 equal slices up to now. */
const ROW_SLICES = 6;

/** Timeframes as a column of tabs beside a table of the holder count from the first snapshot to now. */
export function HolderTimeline({ history }: { history: HolderHistory }) {
  const [range, setRange] = useState<HolderRange>('7d');
  const series = history.series[range];
  const points = history.changes[range];
  const change = points ? holderChange(points) : null;
  /** One snapshot makes no table, and the summary above already says the history is too short. */
  const rows = series && series.length > 1 ? [series[0]!, ...timeSlices(series, ROW_SLICES)] : [];
  return (
    <div class="xg-box xg-timeline">
      <div class="xg-timeline-ranges" role="group" aria-label="Timeframe">
        {HOLDER_RANGES.map((key) => (
          <button key={key} type="button" class={key === range ? 'on' : ''} aria-pressed={key === range} onClick={() => setRange(key)}>
            {RANGE_LABELS[key]}
          </button>
        ))}
      </div>
      <div class="xg-timeline-main">
        <div class="xg-timeline-summary">
          {points && change ? (
            <>
              <b>
                {formatCount(points[0][1])} → {formatCount(points[1][1])}
              </b>{' '}
              <span class={`t-${change.tone}`}>
                {change.text}
                {change.pct ? ` (${change.pct})` : ''}
              </span>
            </>
          ) : (
            <>
              <b>{formatCount(history.latest[1])}</b> <span class="t-faint">{missingHistoryReason(history, range)}</span>
            </>
          )}
        </div>
        {rows.length ? (
          <table>
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Holders</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([time, holders], i) => {
                const delta = i ? holders - rows[i - 1]![1] : null;
                return (
                  <tr key={i}>
                    <td>{formatUtcTime(time)}</td>
                    <td>{formatCount(holders)}</td>
                    <td class={signClass(delta) || 't-faint'}>{delta === null ? 'Start' : formatSignedCount(delta)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : series === null ? (
          <EmptyState icon="users" title={`The ${RANGE_LABELS[range].toLowerCase()} holder chart did not load`}>
            CoinGecko’s {RANGE_LABELS[range].toLowerCase()} holder chart did not answer. Pick another timeframe, or open this token check again in a few minutes.
          </EmptyState>
        ) : null}
      </div>
    </div>
  );
}
