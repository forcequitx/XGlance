import { isSolanaAddress } from '@xglance/shared/solana';
import { useState } from 'preact/hooks';

import { ATTESTATION_PROGRAM, explorerAddressUrl, XGLANCE_CREDENTIAL, XGLANCE_SCHEMA, XGLANCE_SIGNER } from '../lib/config';
import { Icon } from './Icon';

const FACTS = [
  { label: 'Network', value: 'Solana devnet' },
  { label: 'Program', value: ATTESTATION_PROGRAM, note: 'Solana Attestation Service' },
  { label: 'XGlance signer', value: XGLANCE_SIGNER },
  { label: 'Credential', value: XGLANCE_CREDENTIAL, note: 'XGlance' },
  { label: 'Schema', value: XGLANCE_SCHEMA, note: 'xglance-post-check' },
];

const STEPS = [
  'Press Download proof under a call. The file holds the saved record and its salt, both in base64, with the attestation’s address and transaction.',
  'Decode both from base64 and put the salt’s 32 bytes in front of the record’s bytes. The SHA-256 of that, written in base58, is the fingerprint.',
  'Open the attestation’s address on Solscan with the network set to devnet. Its nonce must equal the fingerprint, and its signer, credential and schema must be the ones listed here.',
  'Read the record: it is JSON with the post, the author and the token. The attestation’s token, verdict and price at the post must be the same as the record’s.',
  'Open the transaction. Its block time is when XGlance saved the call, and Solana cannot change it afterwards.',
];

function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    /** A refused clipboard leaves the copy icon as it was; the address stays selectable as text. */
    navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };
  return (
    <button type="button" class="copy-button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy address'} title={copied ? 'Copied' : 'Copy address'}>
      <Icon name={copied ? 'check' : 'copy'} size={13} />
    </button>
  );
}

export function VerifyGuide() {
  return (
    <section class="section verify" id="verify" aria-labelledby="verify-title">
      <div class="wrap verify-grid">
        <div>
          <h2 id="verify-title">Check a proof yourself</h2>
          <p class="lead">Verify on Solana runs these same steps in your browser, against Solana devnet directly. You can also do them by hand.</p>
          <ol class="verify-steps">
            {STEPS.map((step, i) => (
              <li key={i}>
                <span class="step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </div>
        <dl class="facts">
          {FACTS.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>
                {isSolanaAddress(fact.value) ? (
                  <>
                    <a href={explorerAddressUrl(fact.value)} target="_blank" rel="noopener noreferrer" class="address">
                      {fact.value}
                    </a>
                    <CopyValue value={fact.value} />
                  </>
                ) : (
                  fact.value
                )}
                {fact.note && <span class="faint">{fact.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
