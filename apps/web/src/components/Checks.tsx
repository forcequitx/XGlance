import type { JSX } from 'preact';

import { playPicture, riseIn, useMotion } from '../lib/motion';
import { CallerVisual, HoldersVisual, LiquidityVisual, PriceVisual, SafetyVisual, VerdictVisual } from './CheckVisuals';

/** Each check with a drawing of what it shows; `span` is how many of the grid's twelve columns its card takes. */
const CHECKS: Array<{ title: string; text: string; picture: () => JSX.Element; span: 5 | 6 | 7 }> = [
  {
    title: 'Real token or a copy',
    text: 'XGlance compares the token with the coin CoinGecko lists under the same ticker, and marks it Verified, Copy, Lookalike or Not listed.',
    picture: VerdictVisual,
    span: 7,
  },
  { title: 'Price then and now', text: 'The price at the moment of the post, the price now and the peak in between, on a chart you can scrub.', picture: PriceVisual, span: 5 },
  {
    title: 'Real liquidity',
    text: 'Only the SOL, USDC and USDT in the pools count, and liquidity is flagged as fake when the pools claim more than four times that.',
    picture: LiquidityVisual,
    span: 5,
  },
  { title: 'Safety', text: 'Whether anyone can still mint or freeze the token, how much of the main pool is locked, and what the developer holds.', picture: SafetyVisual, span: 7 },
  { title: 'Holders and traders', text: 'How the holder count moved over a day, a week, a month and all time, and the ten most profitable traders.', picture: HoldersVisual, span: 6 },
  {
    title: 'The caller’s own trades',
    text: 'Whether the wallets the author linked themselves bought or received the token before the post, each buy, sell and transfer around it, and what they hold now.',
    picture: CallerVisual,
    span: 6,
  },
];

export function Checks() {
  const scope = useMotion<HTMLElement>((section) => {
    riseIn(section.querySelectorAll('.kicker, .two-tone'), section);
    const tiles = section.querySelectorAll('.check-tile');
    riseIn(tiles, section.querySelector('.check-tiles')!);
    tiles.forEach(playPicture);
  });
  return (
    <section class="section" id="checks" aria-labelledby="checks-title" ref={scope}>
      <div class="wrap">
        <p class="kicker">The checks</p>
        <h2 id="checks-title" class="two-tone">
          Six checks under every post. <span>All token data comes from CoinGecko.</span>
        </h2>
        <ul class="check-tiles">
          {CHECKS.map(({ title, text, picture: Picture, span }) => (
            <li key={title} class={`check-tile span-${span}`}>
              <div class="tile-picture" aria-hidden="true">
                <Picture />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
