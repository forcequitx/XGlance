import { HOLDER_RANGES, type HolderHistory } from '@xglance/shared/api';
import { capitalize, formatCount } from '@xglance/shared/format';

import { Figures } from '@/components/token-check/Figures';
import { Pill, Section } from '@/components/token-check/Section';
import { holderChange, RANGE_LABELS } from '@/lib/holders';

/** How many timeframes rose, fell or stayed: "Up in all 4", "Up in 1 · down in 1"; null when none has a change. */
function changeSummary(tones: string[]): { text: string; tone: 'up' | 'down' | null } | null {
  const count = (tone: string) => tones.filter((t) => t === tone).length;
  const [up, down, flat] = [count('up'), count('down'), count('flat')];
  const parts = [up ? (up === tones.length && up > 1 ? `up in all ${up}` : `up in ${up}`) : '', down ? `down in ${down}` : '', flat ? `flat in ${flat}` : ''].filter(Boolean);
  if (!parts.length) return null;
  return { text: capitalize(parts.join(' · ')), tone: up && !down ? 'up' : down && !up ? 'down' : null };
}

/** The holder count, then a cell per timeframe whose tint strength follows the size of the change, in one section; its pill says
how many timeframes rose and fell. */
export function HolderChanges({ history }: { history: HolderHistory }) {
  const tiles = HOLDER_RANGES.map((range) => {
    const points = history.changes[range];
    return { range, label: RANGE_LABELS[range], change: points ? holderChange(points) : null };
  });
  const largest = Math.max(1, ...tiles.map((tile) => (tile.change ? Math.abs(tile.change.value) : 0)));
  const summary = changeSummary(tiles.flatMap((tile) => (tile.change ? [tile.change.tone] : [])));
  return (
    <Section icon="users" title="Holders now" index={1} pill={summary && <Pill tone={summary.tone}>{summary.text}</Pill>}>
      <div class="xg-big">
        <b>{formatCount(history.latest[1])}</b>
      </div>
      <Figures
        figures={tiles.map(({ label, change }) =>
          change
            ? { label, value: change.text, fit: change.text, tone: `t-${change.tone}`, sub: change.pct || ' ', cls: `tint ${change.tone}`, style: { '--tint': `${Math.round(4 + (Math.abs(change.value) / largest) * 16)}%` } }
            : { label, value: '—', tone: 't-faint', sub: 'Not enough history', cls: 'na' },
        )}
      />
    </Section>
  );
}
