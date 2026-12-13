import type { JSX } from 'preact';

import { PROOFS_PAGE } from '../lib/config';
import { playPicture, riseIn, useMotion } from '../lib/motion';
import { Icon } from './Icon';
import { SaveVisual, SealVisual, VerifyVisual } from './ProofVisuals';

const STEPS: Array<{ title: string; text: string; picture: () => JSX.Element }> = [
  {
    title: 'Save the call',
    text: 'Press Save on Solana under a check. XGlance reads the post from X and keeps the post, the token and its price at the post.',
    picture: SaveVisual,
  },
  {
    title: 'Sealed on Solana',
    text: 'A fingerprint of that record is written to Solana devnet, signed by XGlance, at a time no one can change afterwards.',
    picture: SealVisual,
  },
  {
    title: 'Checked by anyone',
    text: 'Each saved call can be checked in your own browser against Solana, and it stays even when the author deletes the post.',
    picture: VerifyVisual,
  },
];

export function ProofTeaser() {
  const scope = useMotion<HTMLElement>((section) => {
    riseIn(section.querySelectorAll('.kicker, .two-tone'), section);
    const tiles = section.querySelectorAll('.check-tile');
    riseIn([...tiles, section.querySelector('.section-action')!], section.querySelector('.check-tiles')!);
    tiles.forEach(playPicture);
  });
  return (
    <section class="section" id="proof" aria-labelledby="proof-title" ref={scope}>
      <div class="wrap">
        <p class="kicker">Proof of call</p>
        <h2 id="proof-title" class="two-tone">
          Deleted on X. <span>Still on Solana.</span>
        </h2>
        <ol class="check-tiles">
          {STEPS.map(({ title, text, picture: Picture }, i) => (
            <li key={title} class="check-tile span-4">
              <div class="tile-picture" aria-hidden="true">
                <Picture />
              </div>
              <h3>
                <span class="step-index">{i + 1}</span>
                {title}
              </h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <div class="section-action">
          <a class="button outline" href={PROOFS_PAGE} target="_blank" rel="noopener">
            <Icon name="seal" size={16} />
            See every saved call
            <Icon name="external" size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
