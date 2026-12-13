import { HEADLINE } from '@xglance/shared/brand';

import { PROOFS_PAGE } from '../lib/config';
import { gsap, useMotion } from '../lib/motion';
import { DotField } from './DotField';
import { Icon } from './Icon';
import { Mascot } from './Mascot';
import { TokenCheckCard } from './TokenCheckCard';
import { TokenCycler } from './TokenCycler';

/** "Check a token": the verb stays, the rest turns into token tickers. */
const [VERB, ...OBJECT] = HEADLINE.lead.split(' ');

/** Where `element`'s centre is inside `ancestor`, from layout offsets, which a transform does not change. */
function centreWithin(element: HTMLElement, ancestor: HTMLElement) {
  let x = element.offsetWidth / 2;
  let y = element.offsetHeight / 2;
  for (let node: HTMLElement | null = element; node && node !== ancestor; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

/** On load the dots print in, the copy comes into focus and the drawn check rises into view. Scrolling then holds the hero while the
view flies into the check: the copy falls away and the check's panel grows until it covers the screen in the next section's colour. */
function setUpMotion(hero: HTMLElement) {
  gsap.from('.hero-copy > *', { opacity: 0, y: 24, filter: 'blur(8px)', duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.2 });
  gsap.from('.check-card', { y: 120, opacity: 0, duration: 1.2, ease: 'power3.out', delay: 0.45 });

  const stage = hero.querySelector<HTMLElement>('.hero-stage')!;
  const body = hero.querySelector<HTMLElement>('.check-body')!;
  /** The scale at which the panel covers the screen with room to spare, and the move that brings its centre to the screen's. */
  const flight = () => {
    const scale = Math.max(innerWidth / body.offsetWidth, innerHeight / body.offsetHeight) * 1.08;
    const panel = centreWithin(body, stage);
    const origin = { x: stage.offsetWidth / 2, y: stage.offsetHeight / 2 };
    const screen = { x: innerWidth / 2 - stage.offsetLeft, y: innerHeight / 2 - stage.offsetTop };
    return { scale, x: screen.x - origin.x - scale * (panel.x - origin.x), y: screen.y - origin.y - scale * (panel.y - origin.y) };
  };

  gsap
    .timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: '+=110%',
        pin: true,
        scrub: 0.7,
        invalidateOnRefresh: true,
        /** Once the panel covers the screen, the section underneath, in the same colour, shows in its place. */
        onUpdate: ({ progress }) => hero.classList.toggle('flown', progress > 0.995),
      },
    })
    .to('.hero-copy', { y: () => -innerHeight * 0.14, scale: 0.86, opacity: 0, ease: 'power2.in', duration: 0.3 }, 0)
    .to('.dot-field', { opacity: 0, ease: 'none', duration: 0.6 }, 0.2)
    .to('.check-fade', { opacity: 0, ease: 'power1.in', duration: 0.4 }, 0.5)
    .to(stage, { x: () => flight().x, y: () => flight().y, scale: () => flight().scale, ease: 'power2.in', duration: 1 }, 0);
}

export function Hero() {
  const scope = useMotion<HTMLElement>(setUpMotion);
  return (
    <section class="hero" id="top" ref={scope}>
      <DotField />
      <div class="wrap hero-copy">
        <span class="hero-ask-wrap">
          <span class="hero-ask">
            <Icon name="xLogo" size={13} />
            Someone calls a token on X?
          </span>
          <Mascot />
        </span>
        <h1>
          <span class="sr-only">
            {HEADLINE.lead} {HEADLINE.accent}
          </span>
          <span aria-hidden="true">
            <span>
              {VERB} <TokenCycler first={OBJECT.join(' ')} />
            </span>{' '}
            <span class="accent">{HEADLINE.accent}</span>
          </span>
        </h1>
        <p>
          XGlance puts a token check under every post on X that names a Solana token. Before you buy, you see whether it is the real token or a copy, how
          its price moved since the post, and whether its liquidity is real.
        </p>
        <div class="hero-actions">
          <a class="button filled" href="#download">
            <Icon name="down" size={16} />
            Download for Chrome
          </a>
          <a class="button outline" href={PROOFS_PAGE} target="_blank" rel="noopener">
            <Icon name="seal" size={16} />
            See proof of call
          </a>
        </div>
      </div>
      <div class="hero-stage">
        <TokenCheckCard />
      </div>
    </section>
  );
}
