import type { ComponentChildren } from 'preact';

import { Icon, type IconName } from '@/components/Icon';

/** A panel for data that is loading, missing or failed: a dashed box with its icon, title and reason centred, tall enough that the
token check never shrinks to one line; while loading, placeholder bars pulse under the title. `onRetry` adds a Try again button. */
export function EmptyState({ icon, title, loading = false, onRetry, children }: { icon: IconName; title: string; loading?: boolean; onRetry?: () => void; children?: ComponentChildren }) {
  return (
    <div class={`xg-empty ${loading ? 'loading' : ''}`} role="status" aria-busy={loading}>
      <span class={`xg-empty-icon ${icon === 'alert' ? 'warn' : ''}`}>
        <Icon name={icon} size={22} />
      </span>
      <b>{title}</b>
      {children && <p>{children}</p>}
      {onRetry && (
        <button type="button" class="xg-retry" onClick={onRetry}>
          <Icon name="arrowClockwise" size={14} />
          Try again
        </button>
      )}
      {loading && (
        <span class="xg-skeleton" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
