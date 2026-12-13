import { formatShortAddress } from '@xglance/shared/format';

import { XGLANCE_SCHEMA, XGLANCE_SIGNER } from '../lib/config';
import { CHECK_STEPS } from '../lib/verify';
import { Icon } from './Icon';

/** The foot of a check in the extension, with its save button already pressed. */
export function SaveVisual() {
  return (
    <div class="sheet">
      <div class="sheet-row v-row">
        <span class="sheet-token">
          <span class="token-dot">TW</span>
          <b>$TWO</b>
        </span>
        <small class="faint">checked 7m ago</small>
      </div>
      <span class="save-button v-row">
        <Icon name="bookmark" size={15} />
        Save on Solana
      </span>
      <span class="chip tone-up v-pop">
        <Icon name="bookmarkFilled" size={12} />
        Saved
      </span>
    </div>
  );
}

/** What the record is sealed with on Solana devnet: XGlance's key and the schema of a saved check. */
export function SealVisual() {
  return (
    <div class="sheet">
      <span class="seal-lock v-pop">
        <Icon name="lock" size={22} />
      </span>
      <div class="sheet-row v-row">
        <span class="faint">Signed by</span>
        <b>{formatShortAddress(XGLANCE_SIGNER)}</b>
      </div>
      <div class="sheet-row v-row">
        <span class="faint">Schema</span>
        <b>{formatShortAddress(XGLANCE_SCHEMA)}</b>
      </div>
      <div class="sheet-row v-row">
        <span class="faint">Network</span>
        <b>Solana devnet</b>
      </div>
    </div>
  );
}

/** The steps the proofs page runs in the browser, each ticked. */
export function VerifyVisual() {
  return (
    <ul class="sheet tick-list">
      {CHECK_STEPS.map((step) => (
        <li key={step} class="v-row">
          <span class="tick v-pop">
            <Icon name="check" size={11} />
          </span>
          {step}
        </li>
      ))}
    </ul>
  );
}
