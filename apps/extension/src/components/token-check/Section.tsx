import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

import { Icon, type IconName } from '@/components/Icon';

/** A pill's colour; null leaves it muted. */
type PillTone = 'up' | 'down' | 'warn' | null;

/** Above this many characters a pill takes its own line under the title on a narrow card, so the title keeps its room. */
const LONG_PILL = 22;

/** A status pill: its text, with an optional icon, on a faint tint of its tone. */
export function Pill({ tone = null, icon, children }: { tone?: PillTone; icon?: IconName; children: ComponentChildren }) {
  const text = [children].flat().filter((part) => typeof part === 'string' || typeof part === 'number').join('');
  return (
    <span class={`xg-pill ${tone ? `p-${tone}` : ''} ${text.length > LONG_PILL ? 'long' : ''}`}>
      {icon && <Icon name={icon} size={13} />}
      <span>{children}</span>
    </span>
  );
}

/** One section card, named by its title: a header strip with an icon box, the title and an optional pill, over its body. Body lines
and figures start on the icon box's edge; the icon box takes the card's accent, or the warning colour with `warn`. `index` orders
the sections' opening animation; `tall` keeps a card that stands alone at the panel's minimum height. */
export function Section({ icon, warn = false, title, pill, index = 0, tall = false, children }: { icon: IconName; warn?: boolean; title: ComponentChildren; pill?: ComponentChildren; index?: number; tall?: boolean; children: ComponentChildren }) {
  const titleId = useId();
  return (
    <section class={`xg-section ${tall ? 'tall' : ''}`} style={{ '--i': index }} aria-labelledby={titleId}>
      <header class="xg-section-head">
        <span class={`xg-section-icon ${warn ? 'warn' : ''}`}>
          <Icon name={icon} size={16} />
        </span>
        <h3 id={titleId}>{title}</h3>
        {pill}
      </header>
      <div class="xg-section-body">
        <div>
          <div class="xg-section-inner">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** A line of a section's body: its icon in the header's icon column, so the text starts where the title starts. */
export function SectionLine({ icon, tone, children }: { icon: IconName; tone?: 'faint' | 'warn'; children: ComponentChildren }) {
  return (
    <p class={`xg-section-line ${tone ?? ''}`}>
      <span>
        <Icon name={icon} size={16} />
      </span>
      <span>{children}</span>
    </p>
  );
}
