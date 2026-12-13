import { BRAND, HEADLINE } from '@xglance/shared/brand';

import { Icon } from '@/components/Icon';
import { BrandMark, Logo, Wordmark } from '@/components/Logo';
import { Orbit } from '@/components/Orbit';
import { X_HOME_URL } from '@/lib/config';

/** The orbiting letters spell "token" on the inner ring and "xglance" on the outer one. */
const INNER_LETTERS = ['t', 'o', 'k', 'e', 'n'];
const OUTER_LETTERS = ['x', 'g', 'l', 'a', 'n', 'c', 'e'];

const STEPS = [
  { n: 1, title: 'Pin it', text: `Click the puzzle icon in Chrome’s toolbar, then the pin next to ${BRAND}, so its dashboard is one click away.` },
  { n: 2, title: 'Scroll X as usual', text: 'When a post contains a Solana token address, a token check appears under it: the real token or a copy, the price then and now, and real liquidity.' },
  { n: 3, title: 'Open a check', text: 'Press the arrow on a token check to see its safety, holders over time, top traders, pools, and whether the author’s own wallet traded it.' },
];

export function Welcome() {
  return (
    <main class="welcome">
      <section class="w-hero">
        <div class="w-copy">
          <span class="w-brand">
            <Logo />
            <Wordmark />
          </span>
          <h1>
            <span>{HEADLINE.lead}</span> <span>{HEADLINE.accent}</span>
          </h1>
          <p>A token check under every post with a Solana token address: the real token or a copy, the price then and now, and real liquidity.</p>
          <div class="w-cta">
            <a class="glass-button" href={X_HOME_URL} target="_blank" rel="noopener noreferrer">
              Open X
              <Icon name="external" size={15} />
            </a>
            <a class="glass-button quiet" href="#how">
              How it works
            </a>
          </div>
          <p class="w-note">Prices and token data provided by CoinGecko. {BRAND} never asks for your wallet, keys or seed phrase.</p>
        </div>
        <div class="w-orbit" aria-hidden="true">
          <span class="ringline" style={{ inlineSize: '340px', blockSize: '340px' }} />
          <span class="ringline" style={{ inlineSize: '540px', blockSize: '540px' }} />
          <Orbit letters={INNER_LETTERS} radius={170} />
          <Orbit letters={OUTER_LETTERS} radius={270} slow />
          <span class="w-core">
            <BrandMark size={60} />
          </span>
        </div>
      </section>
      <section class="w-steps" id="how" aria-label="How it works">
        {STEPS.map((step) => (
          <div class="w-step" key={step.n}>
            <b>{step.n}</b>
            <div>
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
