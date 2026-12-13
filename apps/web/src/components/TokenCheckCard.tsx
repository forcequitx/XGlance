import { formatMoney, formatPercent } from '@xglance/shared/format';

import { SAMPLE_CHECK } from '../lib/sample-check';
import { Icon } from './Icon';
import { BrandMark } from './Logo';
import { Price } from './Price';
import { PriceLine } from './PriceLine';

/** The extension's check of $TWO, drawn at any size from the figures it showed. The hero flies into `.check-body`, so its surface
is the next section's colour, and the parts marked `.check-fade` fade out on the way in. */
export function TokenCheckCard() {
  const check = SAMPLE_CHECK;
  return (
    <div class="check-card" aria-hidden="true">
      <div class="check-head check-fade">
        <span class="check-token">
          <span class="token-dot">TW</span>
          <b>${check.symbol}</b>
          <Icon name="seal" size={15} />
        </span>
        <span class="check-brand">
          <BrandMark size={18} />
          XGlance
        </span>
      </div>
      <div class="check-move check-fade">
        <Icon name="up" size={26} />
        {formatPercent(check.changePct)}
      </div>
      <p class="check-since check-fade">since the post</p>
      <div class="check-chart check-fade">
        <PriceLine />
      </div>
      <div class="check-body">
        <dl class="check-grid check-fade">
          <div>
            <dt>At post</dt>
            <dd>
              <Price usd={check.atPostUsd} />
            </dd>
          </div>
          <div>
            <dt>Now</dt>
            <dd>
              <Price usd={check.nowUsd} />
            </dd>
          </div>
          <div>
            <dt>Peak · {check.peakAfter}</dt>
            <dd>
              <Price usd={check.peakUsd} />
            </dd>
          </div>
          <div>
            <dt>Real liquidity</dt>
            <dd class="gain">
              {check.realLiquidityShare} · {formatMoney(check.realLiquidityUsd)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
