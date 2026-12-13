import { ICON_PATHS, type IconName } from '@xglance/shared/icons';

export type { IconName };

export function Icon({ name, size = 16, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
