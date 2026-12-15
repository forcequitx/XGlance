import type { PostPresence, SavedProof } from '@xglance/shared/api';
import { formatUtcTime } from '@xglance/shared/format';
import type { IconName } from '@xglance/shared/icons';
import { explorerAddressUrl } from '@xglance/shared/solana';
import { xPostUrl } from '@xglance/shared/x-post';
import { useEffect, useRef, useState } from 'preact/hooks';

import { proofFile, proofPath, readRecord } from '../lib/proofs';
import { CHECK_STEPS, passingDetails, verifyProof, type Verification } from '../lib/verify';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Price } from './Price';

type Tone = 'up' | 'down' | 'warn' | 'flat';

const PRESENCE: Record<PostPresence, { label: string; icon: IconName; tone: Tone }> = {
  'on-x': { label: 'On X', icon: 'xLogo', tone: 'up' },
  'not-on-x': { label: 'No longer on X', icon: 'alert', tone: 'warn' },
  protected: { label: 'Hidden on X', icon: 'lock', tone: 'flat' },
  unknown: { label: 'Not checked yet', icon: 'clock', tone: 'flat' },
};

const CHECKING = 'Checking Solana devnet…';
const NO_ANSWER = 'Solana devnet did not answer. Try again in a moment.';
const MISMATCH = 'This proof does not match what Solana holds.';

type VerifyState = { step: 'idle' } | { step: 'checking' } | { step: 'done'; result: Verification } | { step: 'failed' };

/** Some browsers read a download's file only after `click()` returns, so its temporary address is released this much later. */
const RELEASE_FILE_MS = 40_000;

function downloadProof(proof: SavedProof) {
  const url = URL.createObjectURL(proofFile(proof));
  const link = document.createElement('a');
  link.href = url;
  link.download = `xglance-proof-${proof.postId}-${proof.mint.slice(0, 6)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_FILE_MS);
}

/** What the card's header says: whether X still shows the post, or, while the check is open, how the check stands. */
function headerStatus(verify: VerifyState, presence: PostPresence): { label: string; icon: IconName; tone: Tone } {
  if (verify.step === 'idle') return PRESENCE[presence];
  if (verify.step === 'checking') return { label: 'Checking Solana', icon: 'history', tone: 'flat' };
  if (verify.step === 'failed') return { label: 'No answer', icon: 'alert', tone: 'warn' };
  return verify.result.passed ? { label: 'Genuine', icon: 'seal', tone: 'up' } : { label: 'Does not match', icon: 'alertCircle', tone: 'down' };
}

const genuine = (writtenAt: number | null, savedBeforeGone: boolean) =>
  `Genuine: XGlance saved this exact post${writtenAt === null ? '' : ` on ${formatUtcTime(writtenAt)} UTC`}${savedBeforeGone ? ', before it was found gone from X' : ''}.`;

/** A button label with a shorter wording for narrow cards. */
function SegLabel({ long, short }: { long: string; short: string }) {
  return (
    <span class="seg-label">
      <span class="long">{long}</span>
      <span class="short">{short}</span>
    </span>
  );
}

/** One saved call: the post as it was saved, its price at the post and now, and whether X still shows it. Verify on Solana pulls a
sheet up inside the card with the check against Solana, which runs in this browser. The card is always as tall as the open sheet,
and the post's box takes the room the sheet does not need. */
export function ProofCard({ proof }: { proof: SavedProof }) {
  const record = readRecord(proof);
  /** The record keeps the price as the plain decimal text written on Solana, empty when none was known; Number() is only for drawing it. */
  const atPost = record.priceAtPostUsd === '' ? null : Number(record.priceAtPostUsd);
  const [verify, setVerify] = useState<VerifyState>({ step: 'idle' });
  /** Counts runs, so a check that answers after the sheet was closed or run again is dropped. */
  const runId = useRef(0);
  const sheet = useRef<HTMLDivElement>(null);
  const verifyButton = useRef<HTMLButtonElement>(null);
  const open = verify.step !== 'idle';
  const wasOpen = useRef(open);

  const runCheck = () => {
    const id = ++runId.current;
    setVerify({ step: 'checking' });
    verifyProof(proof)
      .then((result) => runId.current === id && setVerify({ step: 'done', result }))
      .catch(() => runId.current === id && setVerify({ step: 'failed' }));
  };
  const close = () => {
    runId.current++;
    setVerify({ step: 'idle' });
  };

  /** Focus follows the sheet: into it when it opens, back to Verify on Solana when it closes. */
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    (open ? sheet.current : verifyButton.current)?.focus({ preventScroll: true });
  }, [open]);

  const status = headerStatus(verify, proof.presence);

  return (
    <article class="proof-card" data-open={open ? '' : undefined}>
      <header class="proof-bar">
        <Avatar handle={record.handle} name={record.name} />
        <span class="who">
          <b>{record.name}</b>
          <span>
            @{record.handle} ·{' '}
            {/** The post's time links to this call's own page, an address that keeps working after X removes the post. */}
            <a href={proofPath(record.postId)} title="Link to this call">
              {formatUtcTime(record.postedAt)} UTC
            </a>
          </span>
        </span>
        <span class="proof-status-slot" role="status">
          <span key={status.label} class={`proof-status tone-${status.tone} ${verify.step === 'checking' ? 'busy' : ''}`}>
            <Icon name={status.icon} size={13} />
            {status.label}
          </span>
        </span>
      </header>
      <div class="proof-stage">
        <div class="proof-body" inert={open}>
          <p class="proof-text" tabIndex={0}>
            {record.text}
          </p>
          <dl class="proof-prices">
            <div>
              <dt>At post</dt>
              <dd>
                <Price usd={atPost} />
              </dd>
            </div>
            <div>
              <dt>Now</dt>
              <dd>
                <Price usd={proof.priceNowUsd} />
              </dd>
            </div>
          </dl>
          <div class="proof-seg switching">
            <button type="button" class="primary" ref={verifyButton} onClick={runCheck}>
              <Icon name="shield" size={15} />
              <SegLabel long="Verify on Solana" short="Verify" />
            </button>
            {/** Shown also for a post that is gone: X's own page then shows that it was removed. */}
            <a href={xPostUrl(record.handle, record.postId)} target="_blank" rel="noopener noreferrer">
              <Icon name="xLogo" size={15} />
              <SegLabel long="Open on X" short="Post" />
            </a>
            <a href={explorerAddressUrl(proof.address)} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={15} />
              <SegLabel long="Solana record" short="Record" />
            </a>
            <button type="button" onClick={() => downloadProof(proof)}>
              <Icon name="download" size={15} />
              <SegLabel long="Download proof" short="Download" />
            </button>
          </div>
        </div>
        <div class="proof-sheet" ref={sheet} tabIndex={-1} inert={!open}>
          <span class="proof-grab" aria-hidden="true" />
          <VerifySheet proof={proof} verify={verify} />
          <div class="proof-seg">
            <button type="button" class="primary" onClick={runCheck} disabled={verify.step === 'checking'}>
              <Icon name="shield" size={15} />
              {verify.step === 'checking' ? (
                <SegLabel long="Checking Solana…" short="Checking…" />
              ) : verify.step === 'failed' ? (
                <SegLabel long="Try again" short="Try again" />
              ) : (
                <SegLabel long="Verify again" short="Verify again" />
              )}
            </button>
            <button type="button" onClick={close}>
              <Icon name="chevronDown" size={14} />
              <SegLabel long="Back to the post" short="Back" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

/** The check against Solana as the sheet shows it. Each line keeps room for the longest thing it can say, hidden until there is
something to say, so the sheet, and with it the card, keeps one height through every state. */
function VerifySheet({ proof, verify }: { proof: SavedProof; verify: VerifyState }) {
  /** The address stands in for the fingerprint, which has the same short form, and the save time for the block time. */
  const reserved = passingDetails(proof, proof.address, proof.savedAt);
  const result = verify.step === 'done' ? verify.result : null;
  const savedBeforeGone = result?.writtenAt != null && proof.missingSince !== null && result.writtenAt <= proof.missingSince;
  const summary = result ? (result.passed ? genuine(result.writtenAt, savedBeforeGone) : MISMATCH) : verify.step === 'failed' ? NO_ANSWER : CHECKING;
  const tone = result ? (result.passed ? 'up' : 'down') : verify.step === 'failed' ? 'warn' : '';
  return (
    <>
      <div class="proof-summary">
        {[genuine(proof.savedAt, proof.missingSince !== null), NO_ANSWER, MISMATCH].map((text) => (
          <span key={text} class="reserve" aria-hidden="true">
            {text}
          </span>
        ))}
        <span class={tone}>{summary}</span>
      </div>
      <ol class="proof-checks">
        {CHECK_STEPS.map((label, i) => {
          const check = result?.checks[i];
          return (
            <li key={label} class={check ? (check.passed ? 'passed' : 'failed') : verify.step === 'checking' ? 'waiting' : ''} style={`--i: ${i}`}>
              <b>{label}</b>
              <span class="proof-detail">
                <span class="reserve" aria-hidden="true">
                  {reserved[i]}
                </span>
                {check && <span>{check.detail}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
