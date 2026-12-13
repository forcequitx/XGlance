import { HEADLINE } from '@xglance/shared/brand';

import { Icon, type IconName } from '@/components/Icon';

import { Mascot } from './Mascot';

/** What each token check shows, in the order the intro lists it. */
const FACTS: Array<[IconName, string]> = [
  ['seal', 'Real or copy'],
  ['trendUp', 'Price then and now'],
  ['droplet', 'Real liquidity'],
  ['user', 'Poster’s own trades'],
];

/** The top of Today: the question a reader has when a token is called on X, the headline that answers it, and what each
token check shows. */
export function Intro() {
  return (
    <div class="intro">
      <span class="intro-ask-wrap">
        <span class="intro-ask">
          <Icon name="xLogo" size={13} />
          Someone calls a token on X?
        </span>
        <Mascot />
      </span>
      <h1>
        {HEADLINE.lead} <span>{HEADLINE.accent}</span>
      </h1>
      <p>Do your own research at a glance, right under the post.</p>
      <ul class="intro-facts">
        {FACTS.map(([icon, label]) => (
          <li key={label}>
            <span>
              <Icon name={icon} size={17} />
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
