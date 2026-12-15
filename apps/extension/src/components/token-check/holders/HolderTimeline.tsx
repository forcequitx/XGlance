import { HOLDER_RANGES, type HolderHistory, type HolderRange } from '@xglance/shared/api';
import { formatCount, formatSignedCount, formatUtcTime } from '@xglance/shared/format';

import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/token-check/EmptyState';
import { Pill, Section } from '@/components/token-check/Section';
import { holderChange, missingHistoryReason, RANGE_LABELS, timeSlices } from '@/lib/holders';
import { signClass } from '@/lib/tone';

/** Table rows: the first snapshot, then the count at the end of 6 equal slices up to now. */
const ROW_SLICES = 6;

/** One section: the timeframes as equal buttons, the count at the start and now, and a table of the holder count from the first
snapshot to now; the change is the section's pill. `onRetry` is set only when a CoinGecko call failed, so loading again can help. */
export function HolderTimeline({ history, range, onRange, onRetry }: { history: HolderHistory; range: HolderRange; onRange: (range: HolderRange) => void; onRetry?: () => void }) {
  const series = history.series[range];
  const points = history.changes[range];
  const change = points ? holderChange(points) : null;
  /** One snapshot makes no table, and the summary above already says the history is too short. */
  const rows = series && series.length > 1 ? [series[0]!, ...timeSlices(series, ROW_SLICES)] : [];
  return (
    <Section icon="chartUp" title="Holders over time" index={1} pill={change && <Pill tone={change.tone === 'flat' ? null : change.tone}>{change.pct ? `${change.text} (${change.pct})` : change.text}</Pill>}>
      <div class="xg-switch" role="group" aria-label="Timeframe" style={{ '--n': HOLDER_RANGES.length }}>
        {HOLDER_RANGES.map((key) => (
          <button key={key} type="button" class={key === range ? 'on' : ''} aria-pressed={key === range} onClick={() => onRange(key)}>
            {RANGE_LABELS[key]}
          </button>
        ))}
      </div>
      {series === null && onRetry ? (
        <EmptyState icon="users" title={`The ${RANGE_LABELS[range].toLowerCase()} holder chart did not load`} onRetry={onRetry}>
          CoinGecko’s {RANGE_LABELS[range].toLowerCase()} holder chart did not answer. Pick another timeframe, or try again.
        </EmptyState>
      ) : series === null ? (
        <EmptyState icon="users" title={`No ${RANGE_LABELS[range].toLowerCase()} holder chart yet`}>
          CoinGecko has no {RANGE_LABELS[range].toLowerCase()} holder chart of this token yet. Pick another timeframe.
        </EmptyState>
      ) : (
        <>
          <div class="xg-big">
            {points ? (
              <b>
                {formatCount(points[0][1])}
                <Icon name="arrowRight" size={20} />
                {formatCount(points[1][1])}
              </b>
            ) : (
              <>
                <b>{formatCount(history.latest[1])}</b>
                <span>{missingHistoryReason(history, range)}</span>
              </>
            )}
          </div>
          {rows.length > 0 && (
            <table class="xg-table">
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
          )}
        </>
      )}
    </Section>
  );
}
