import type { SavedPost, TokenCheck } from '@xglance/shared/api';
import { WEBSITE } from '@xglance/shared/brand';
import { explorerAddressUrl } from '@xglance/shared/solana';
import { useEffect, useRef, useState } from 'preact/hooks';

import { Icon } from '@/components/Icon';
import { sendMessage } from '@/lib/messages';
import type { SaveFailure } from '@/lib/saves';
import { checkKey } from '@/lib/storage';

import { checkItem } from './useLookup';

/** A pending save is asked about every 4 seconds for 2 minutes, longer than a devnet transaction takes to land or expire. */
const POLL_MS = 4000;
const MAX_POLLS = 30;
const SITE = new URL(WEBSITE).host;

const SAVE_LABEL = 'Save on Solana';
/** Shown on the button itself, so a failure never adds a line to the footer; each fits in the width of SAVE_LABEL, and the
button's title gives the full reason. */
const FAILURE_LABEL: Record<SaveFailure, string> = {
  busy: 'Retry later',
  gone: 'Not on X',
  refused: 'Can’t be saved',
  failed: 'Retry save',
};
const FAILURE_TITLE: Record<SaveFailure, string> = {
  busy: 'Saving is busy right now; try again in a few minutes',
  gone: 'X does not show this post, so it cannot be saved',
  refused: 'This post cannot be saved: it does not name this token, or its author differs',
  failed: 'The save did not finish; press to try again',
};
/** Failures that saving again cannot fix. */
const PERMANENT_FAILURES: ReadonlySet<SaveFailure> = new Set(['gone', 'refused']);

type SaveState = { step: 'loading' } | { step: 'ready'; failure: SaveFailure | null } | { step: 'saving' } | { step: 'saved'; saved: SavedPost };

/** A label that always takes at least the width of SAVE_LABEL, so the footer keeps its line as the control changes state. */
function SaveLabel({ text }: { text: string }) {
  return (
    <span class="xg-save-label">
      <span>{text}</span>
      <span class="xg-save-room" aria-hidden="true">
        {SAVE_LABEL}
      </span>
    </span>
  );
}

/** Saves the token check of this post on Solana devnet, or links to the saved attestation. A save still being written when the
check opens is followed until Solana confirms it. */
export function SaveControl({ check }: { check: TokenCheck }) {
  const item = checkItem(check);
  const key = checkKey(item);
  const [state, setState] = useState<SaveState>({ step: 'loading' });
  /** The post whose answers may still be shown; answers that arrive after the check closes or moves to another post are dropped. */
  const shown = useRef<string | null>(key);

  /** Shows an answer, asking again while it is pending. `missing` is what an answer of null means: not saved yet when the check
  opens, a save cut short while following one. */
  const settle = async (forKey: string, first: SavedPost | SaveFailure | null, missing: SaveFailure | null) => {
    let answer = first;
    for (let polls = 0; shown.current === forKey; polls++) {
      if (answer === null || typeof answer === 'string') return setState({ step: 'ready', failure: answer ?? missing });
      if (answer.status !== 'pending') return setState({ step: 'saved', saved: answer });
      if (polls === MAX_POLLS) return setState({ step: 'ready', failure: 'failed' });
      setState({ step: 'saving' });
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      if (shown.current !== forKey) return;
      answer = await sendMessage('savedPost', item).catch(() => null);
    }
  };

  useEffect(() => {
    shown.current = key;
    setState({ step: 'loading' });
    void sendMessage('savedPost', item)
      .catch(() => null)
      .then((answer) => settle(key, answer, null));
    return () => {
      shown.current = null;
    };
  }, [key]);

  const save = () => {
    setState({ step: 'saving' });
    void sendMessage('savePost', item)
      .catch((): SaveFailure => 'failed')
      .then((answer) => settle(key, answer, 'failed'));
  };

  const failure = state.step === 'ready' ? state.failure : null;
  const matches = state.step === 'saved' && state.saved.status === 'saved';
  /** The live region stays mounted while the button turns into the saved link, so "Saved" is announced too. */
  return (
    <span class="xg-save-slot" aria-live="polite">
      {state.step === 'saved' ? (
        <a
          class={`xg-save ${matches ? '' : 't-warn'}`}
          href={explorerAddressUrl(state.saved.address)}
          target="_blank"
          rel="noopener noreferrer"
          title={matches ? `Saved publicly on ${SITE} and Solana devnet; opens its record on Solana` : 'The save is missing or changed on Solana; opens where it should be'}
        >
          <Icon name={matches ? 'bookmarkFilled' : 'bookmark'} size={12} />
          <SaveLabel text={matches ? 'Saved' : 'Not on Solana'} />
        </a>
      ) : (
        <button
          type="button"
          class={`xg-save ${failure ? 't-warn' : ''}`}
          onClick={save}
          disabled={state.step !== 'ready' || (failure !== null && PERMANENT_FAILURES.has(failure))}
          title={failure ? FAILURE_TITLE[failure] : `Saves this post and its token check publicly on ${SITE} and Solana devnet`}
        >
          {state.step === 'saving' ? (
            <span class="xg-save-spin">
              <Icon name="history" size={12} />
            </span>
          ) : (
            <Icon name="bookmark" size={12} />
          )}
          <SaveLabel text={state.step === 'saving' ? 'Saving…' : failure ? FAILURE_LABEL[failure] : SAVE_LABEL} />
        </button>
      )}
    </span>
  );
}
