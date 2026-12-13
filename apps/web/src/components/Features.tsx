import { riseIn, useMotion } from '../lib/motion';
import { Showcase } from './Showcase';

/** Where the hero's flight lands: its surface is this section's colour. The extension part by part, as real screenshots. The copy
rises in as the flight ends, which is when this section's top reaches the top of the screen. */
export function Features() {
  /** The header's link lands with this section's top exactly at the screen's top, where a 'top top' start would not yet count as
  entered, so the entrance starts a little before. */
  const scope = useMotion<HTMLElement>((section) => riseIn(section.querySelectorAll('.kicker, .two-tone, .showcase'), section, 'top 10%'));
  return (
    <section class="section features" id="features" aria-labelledby="features-title" ref={scope}>
      <div class="wrap">
        <p class="kicker">What it shows</p>
        <h2 id="features-title" class="two-tone">
          One line under the post. <span>Open it for the rest.</span>
        </h2>
        <Showcase />
      </div>
    </section>
  );
}
