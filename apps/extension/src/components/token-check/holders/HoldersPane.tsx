import type { HolderHistory, HolderRange, TokenActivity, TokenCheck } from '@xglance/shared/api';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

import { Tabs, type TabItem } from '@/components/Tabs';
import { EmptyState } from '@/components/token-check/EmptyState';
import type { Lookup } from '@/components/token-check/useLookup';

import { HolderChanges } from './HolderChanges';
import { HolderShare } from './HolderShare';
import { HolderTimeline } from './HolderTimeline';

type View = 'count' | 'share' | 'time';
const VIEWS: Array<TabItem<View>> = [
  { key: 'count', label: 'Holders' },
  { key: 'share', label: 'Share held' },
  { key: 'time', label: 'Over time' },
];

/** Holder count changes, who holds the supply, and the count over time, each as section cards under three equal buttons; the
history parts wait for the opened check's activity. The timeframe is kept here, so it survives loading the history again. */
export function HoldersPane({ check, activity, onRetry }: { check: TokenCheck; activity: Lookup<TokenActivity>; onRetry: () => void }) {
  const [view, setView] = useState<View>('count');
  const [range, setRange] = useState<HolderRange>('7d');
  const holders = check.token.holders;
  if (holders === null) {
    return (
      <EmptyState icon="users" title="No holder data yet">
        CoinGecko has not counted this token’s holders yet. New tokens usually get a count within a few hours.
      </EmptyState>
    );
  }
  const history = activity.status === 'ready' ? activity.value.holderHistory : null;
  /** Loading again helps only when a call failed; a chart CoinGecko answered without snapshots would come back the same. */
  const failed = activity.status === 'failed' || (activity.status === 'ready' && activity.value.partial);
  const withHistory = (draw: (history: HolderHistory) => ComponentChildren) =>
    activity.status === 'loading' ? (
      <EmptyState icon="users" title="Loading holder history…" loading />
    ) : history ? (
      draw(history)
    ) : failed ? (
      <EmptyState icon="users" title="Holder history is not available right now" onRetry={onRetry}>
        The holder history did not load.
      </EmptyState>
    ) : (
      <EmptyState icon="users" title="No holder history yet">
        CoinGecko has no holder snapshots of this token yet.
      </EmptyState>
    );
  return (
    <div class="xg-holders">
      <Tabs items={VIEWS} selected={view} onSelect={setView} look="chip" label="Holder views">
        {view === 'count' && withHistory((h) => <HolderChanges history={h} />)}
        {view === 'share' && <HolderShare check={check} holders={holders} />}
        {view === 'time' && withHistory((h) => <HolderTimeline history={h} range={range} onRange={setRange} onRetry={failed ? onRetry : undefined} />)}
      </Tabs>
    </div>
  );
}
