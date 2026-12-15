import { riseIn, useMotion } from '../lib/motion';

/** The extension's own rules, each with the number it turns on: the fake-liquidity ratio in the extension's `lib/liquidity.ts`,
the window the server's `token-check/post-trades.ts` reads before a post, and the traders the Traders tab lists. */
const RULES = [
  { figure: '4×', text: 'Pools that claim more than four times the SOL, USDC and USDT really in them are marked as fake liquidity.' },
  { figure: '30 days', text: 'The wallets the author linked are checked for buys and transfers of the token in the 30 days before the post.' },
  { figure: 'Top 10', text: 'Each check lists the ten traders who made the most from the token, and what each one bought and sold.' },
];

export function Rules() {
  const scope = useMotion<HTMLElement>((section) => {
    riseIn(section.querySelectorAll('.kicker, .two-tone'), section);
    riseIn(section.querySelectorAll('.rules li'), section.querySelector('.rules')!);
  });
  return (
    <section class="section" aria-labelledby="rules-title" ref={scope}>
      <div class="wrap">
        <p class="kicker">How it decides</p>
        <h2 id="rules-title" class="two-tone">
          Rules, not vibes. <span>Every token is checked the same way.</span>
        </h2>
        <ul class="rules">
          {RULES.map((rule) => (
            <li key={rule.figure}>
              <p class="rule-figure">{rule.figure}</p>
              <p>{rule.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
