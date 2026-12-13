import type { ComponentChildren } from 'preact';

import { Icon, type IconName } from '@/components/Icon';

/** A panel for data that is loading, missing or failed: a fixed minimum height keeps the token check from shrinking to one line. */
export function EmptyState({ icon, title, loading = false, children }: { icon: IconName; title: string; loading?: boolean; children?: ComponentChildren }) {
  return (
    <div class={`xg-empty ${loading ? 'loading' : ''}`} role="status" aria-busy={loading}>
      <span class="xg-empty-icon">
        <Icon name={icon} size={18} />
      </span>
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  );
}
