import { useEffect, useState } from 'preact/hooks';

import { reducedMotion } from '../lib/motion';

/** Tickers of well-known Solana tokens that the headline's word turns into, one after another. */
const TICKERS = ['$BONK', '$WIF', '$JUP', '$PENGU', '$POPCAT', '$RAY'];
const SWITCH_MS = 2200;

/** A word of the headline that turns into one token ticker after another, starting from `first`; each new word comes into focus. */
export function TokenCycler({ first }: { first: string }) {
  const words = [first, ...TICKERS];
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % words.length), SWITCH_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <span class="cycler">
      <span key={index} class="cycler-word">
        {words[index]}
      </span>
    </span>
  );
}
