import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

import { Icon, type IconName } from './Icon';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  /** Drawn before the label; on icon tabs the label shows only on the selected tab. */
  icon?: IconName;
}

/** Classes of the tab row and the panel: the token check's icon tabs, the chip tabs of its holder and Poster sections, or the
popup's sections. */
const LOOKS = {
  icon: { row: 'xg-tabs icon', panel: 'xg-panel' },
  chip: { row: 'xg-tabs chip', panel: 'xg-panel' },
  section: { row: 'section-tabs', panel: 'section-panel' },
};

/** A row of tabs and the selected panel. As in the ARIA tabs pattern, Tab reaches only the selected tab, and the arrow, Home
and End keys move between tabs. */
export function Tabs<K extends string>({ items, selected, onSelect, look, label, children }: { items: Array<TabItem<K>>; selected: K; onSelect: (key: K) => void; look: keyof typeof LOOKS; label: string; children: ComponentChildren }) {
  const id = useId();
  const index = items.findIndex((item) => item.key === selected);
  const onKeyDown = (e: KeyboardEvent) => {
    const last = items.length - 1;
    const targets: Record<string, number> = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last };
    const next = targets[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onSelect(items[next]!.key);
    ((e.currentTarget as HTMLElement).children[next] as HTMLElement).focus();
  };
  return (
    <>
      <div class={LOOKS[look].row} role="tablist" aria-label={label} style={{ '--tab-index': index }} onKeyDown={onKeyDown}>
        {items.map((item) => (
          <button key={item.key} type="button" role="tab" id={`${id}-${item.key}`} aria-controls={`${id}-panel`} aria-selected={item.key === selected} aria-label={item.label} title={item.icon && item.label} tabIndex={item.key === selected ? 0 : -1} class={item.key === selected ? 'on' : ''} onClick={() => onSelect(item.key)}>
            {item.icon && <Icon name={item.icon} size={16} />}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div class={LOOKS[look].panel} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${selected}`} key={selected}>
        {children}
      </div>
    </>
  );
}
