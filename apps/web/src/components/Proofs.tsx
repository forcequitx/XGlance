import type { SavedProof } from '@xglance/shared/api';
import { useEffect, useState } from 'preact/hooks';

import { fetchProofs } from '../lib/proofs';
import { Icon } from './Icon';
import { ProofCard } from './ProofCard';

type ProofsState = { step: 'loading' } | { step: 'failed' } | { step: 'ready'; proofs: SavedProof[]; nextBefore: number | null; loadingMore: boolean; moreFailed: boolean };

/** Placeholder cards while the first page loads, in the grid the proofs take. */
const PLACEHOLDERS = 4;

export function Proofs() {
  const [state, setState] = useState<ProofsState>({ step: 'loading' });

  const load = () => {
    setState({ step: 'loading' });
    fetchProofs(null)
      .then((page) => setState({ step: 'ready', proofs: page.proofs, nextBefore: page.nextBefore, loadingMore: false, moreFailed: false }))
      .catch(() => setState({ step: 'failed' }));
  };
  useEffect(load, []);

  const loadMore = () => {
    if (state.step !== 'ready' || state.nextBefore === null) return;
    const shown = state;
    setState({ ...shown, loadingMore: true });
    fetchProofs(shown.nextBefore)
      .then((page) => setState({ step: 'ready', proofs: [...shown.proofs, ...page.proofs], nextBefore: page.nextBefore, loadingMore: false, moreFailed: false }))
      .catch(() => setState({ ...shown, loadingMore: false, moreFailed: true }));
  };

  return (
    <section class="section" id="proofs" aria-labelledby="proofs-title">
      <div class="wrap">
        <h1 id="proofs-title">Proof of call</h1>
        <p class="lead">
          Every call saved with XGlance, newest first. Each one is an attestation on Solana devnet signed by XGlance, and you can check it right here in
          your browser. When a post disappears from X, its saved copy stays.
        </p>
        {state.step === 'loading' && (
          <div class="proof-grid" aria-busy="true">
            <p class="sr-only" role="status">
              Loading the saved calls…
            </p>
            {Array.from({ length: PLACEHOLDERS }, (_, i) => (
              <div key={i} class="proof-card placeholder" />
            ))}
          </div>
        )}
        {state.step === 'failed' && (
          <div class="proofs-empty">
            <Icon name="alertCircle" size={26} />
            <p>The saved calls could not be loaded.</p>
            <button type="button" class="button outline" onClick={load}>
              Try again
            </button>
          </div>
        )}
        {state.step === 'ready' && state.proofs.length === 0 && state.nextBefore === null && (
          <div class="proofs-empty">
            <Icon name="bookmark" size={26} />
            <p>No calls saved yet</p>
          </div>
        )}
        {/** A page whose every record was unreadable shows no cards but still links to the older ones. */}
        {state.step === 'ready' && (state.proofs.length > 0 || state.nextBefore !== null) && (
          <>
            <div class="proof-grid">
              {state.proofs.map((proof) => (
                <ProofCard key={`${proof.postId}:${proof.mint}`} proof={proof} />
              ))}
            </div>
            {state.nextBefore !== null && (
              <div class="proofs-more">
                <button type="button" class="button outline" onClick={loadMore} disabled={state.loadingMore}>
                  {state.loadingMore ? 'Loading…' : state.moreFailed ? 'Could not load. Try again' : 'Show older calls'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
