import type { JSX } from 'preact';

import { gsap, riseIn, useMotion } from '../lib/motion';
import { CopiesArt, DeletedArt, LiquidityArt } from './RiskArt';

const RISKS: Array<{ kicker: string; title: string; text: string; art: () => JSX.Element }> = [
  {
    kicker: 'Copies',
    title: 'Copies with famous names',
    text: 'Anyone can launch a token with a well-known ticker. The one in a post is often a copy of the coin you think it is.',
    art: CopiesArt,
  },
  {
    kicker: 'Liquidity',
    title: 'Liquidity that is not there',
    text: 'A pool can look deep because it prices its own token. When you sell, there is little real money on the other side.',
    art: LiquidityArt,
  },
  {
    kicker: 'Deleted calls',
    title: 'Calls that disappear',
    text: 'After a token dumps, the post that called it can be deleted, and with it any record of who said what, and when.',
    art: DeletedArt,
  },
];

/** Each card rises in, then its drawing plays: once, the copies slide out from behind the real coin and the tank fills to a thin
layer far below the line the pools claim; with the scroll, the post dissolves square by square. The `(i * 37) % 23`-style
offsets give each square a fixed, scattered path. */
function setUpMotion(section: HTMLElement) {
  riseIn(section.querySelectorAll('.kicker, .two-tone'), section);
  riseIn(section.querySelectorAll('.risk-card'), section.querySelector('.risk-cards')!);
  const [copies, liquidity, deleted] = section.querySelectorAll<HTMLElement>('.risk-card');
  const once = (trigger: Element) => ({ trigger, start: 'top 70%', once: true });
  gsap
    .timeline({ scrollTrigger: once(copies!), delay: 0.3 })
    .from('.art-copy-left', { x: 70, opacity: 0, duration: 0.9, ease: 'power3.out' })
    .from('.art-copy-right', { x: -70, opacity: 0, duration: 0.9, ease: 'power3.out' }, '<')
    .from(copies!.querySelectorAll('.art-tag'), { scale: 0.6, opacity: 0, transformOrigin: '50% 100%', duration: 0.5, stagger: 0.1, ease: 'back.out(2)' }, '-=0.3');
  gsap
    .timeline({ scrollTrigger: once(liquidity!), delay: 0.3 })
    .from('.art-water', { scaleY: 0, transformOrigin: '50% 100%', duration: 1, ease: 'power2.out' })
    .from('.art-claimed', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.8, ease: 'power2.inOut' }, 0.2)
    .from('.art-gap', { opacity: 0, scaleY: 0.4, transformOrigin: '50% 50%', duration: 0.6, ease: 'power3.out' }, 0.7);
  gsap.to('.art-dissolve rect', {
    x: (i: number) => 26 + (i % 6) * 9 + ((i * 37) % 23),
    y: (i: number) => -24 - ((i * 53) % 41),
    rotate: (i: number) => ((i * 29) % 50) - 25,
    opacity: 0,
    ease: 'power1.in',
    stagger: { each: 0.012, from: 'end' },
    scrollTrigger: { trigger: deleted!, start: 'top 75%', end: 'bottom 45%', scrub: 0.6 },
  });
  gsap.from('.art-deleted', { opacity: 0, y: 12, scrollTrigger: { trigger: deleted!, start: 'top 45%', end: 'top 25%', scrub: 0.6 } });
}

export function Problem() {
  const scope = useMotion<HTMLElement>(setUpMotion);
  return (
    <section class="section" id="why" aria-labelledby="problem-title" ref={scope}>
      <div class="wrap">
        <p class="kicker">The problem</p>
        <h2 id="problem-title" class="two-tone">
          A call on X is not a check. <span>These are the traps a post does not show you.</span>
        </h2>
        <ul class="risk-cards">
          {RISKS.map(({ kicker, title, text, art: Art }) => (
            <li key={title} class="risk-card">
              <div>
                <p class="risk-kicker">{kicker}</p>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <Art />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
