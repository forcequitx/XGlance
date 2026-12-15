import { PROOFS_PER_PAGE, type ProofList, type SavedProof } from '@xglance/shared/api';
import { isPostId } from '@xglance/shared/x-post';
import { useEffect, useRef, useState } from 'preact/hooks';

import { fetchPostProofs, fetchProofs, POST_PARAM, postIdFromLink } from '../lib/proofs';
import { Icon } from './Icon';
import { ProofCard } from './ProofCard';

/** Placeholder cards while proofs load, in the grid the proofs take. */
const PLACEHOLDERS = PROOFS_PER_PAGE;

const postParam = () => new URLSearchParams(location.search).get(POST_PARAM);

/** The proofs page: every saved call a page at a time, or, with `?post=` in its address, the calls of one post. */
export function Proofs() {
  const [post, setPost] = useState<string | null>(postParam);

  /** Back and forward in the browser move between the list and the posts opened from it. */
  useEffect(() => {
    const onPop = () => setPost(postParam());
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const show = (postId: string | null) => {
    if (postId === post) return;
    history.pushState(null, '', postId === null ? location.pathname : `${location.pathname}?${POST_PARAM}=${postId}`);
    setPost(postId);
  };

  return (
    <section class="section" id="proofs" aria-labelledby="proofs-title">
      <div class="wrap">
        <h1 id="proofs-title">Proof of call</h1>
        <p class="lead">
          Every call saved with XGlance, newest first. Each one is an attestation on Solana devnet signed by XGlance, and you can check it right here in
          your browser. When a post disappears from X, its saved copy stays.
        </p>
        <ProofFinder onFind={show} />
        {post === null ? <ProofPages /> : <PostProofsView key={post} postId={post} onAll={() => show(null)} />}
      </div>
    </section>
  );
}

/** Finds a post's calls from its link on X, even once X removed the post, from a link to its proofs here, or from its ID. */
function ProofFinder({ onFind }: { onFind: (postId: string) => void }) {
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const submit = (e: Event) => {
    e.preventDefault();
    const postId = postIdFromLink(text);
    setWrong(postId === null);
    if (postId !== null) onFind(postId);
  };
  return (
    <form class="proofs-find" onSubmit={submit} role="search">
      <label class="sr-only" for="proofs-find-input">
        A post's link on X, or its ID
      </label>
      <input
        id="proofs-find-input"
        type="text"
        inputMode="url"
        autoComplete="off"
        spellcheck={false}
        placeholder="Paste a post's link on X"
        value={text}
        onInput={(e) => {
          setText(e.currentTarget.value);
          setWrong(false);
        }}
        aria-invalid={wrong}
        aria-describedby={wrong ? 'proofs-find-error' : undefined}
      />
      <button type="submit" class="button outline">
        Find
      </button>
      {wrong && (
        <p class="proofs-find-error" id="proofs-find-error" role="alert">
          That is not a link to a post on X.
        </p>
      )}
    </form>
  );
}

/** `proofs` is null when no call from the post is saved, and empty when its saved calls cannot be drawn. */
type PostState = { step: 'loading' } | { step: 'failed' } | { step: 'ready'; proofs: SavedProof[] | null };

/** The saved calls of one post, one per token it names, with the way back to every call. */
function PostProofsView({ postId, onAll }: { postId: string; onAll: () => void }) {
  const valid = isPostId(postId);
  const [state, setState] = useState<PostState>({ step: 'loading' });

  const load = () => {
    if (!valid) return;
    setState({ step: 'loading' });
    fetchPostProofs(postId)
      .then((proofs) => setState({ step: 'ready', proofs }))
      .catch(() => setState({ step: 'failed' }));
  };
  useEffect(load, [postId]);

  return (
    <>
      <div class="proofs-back">
        <button type="button" class="button outline" onClick={onAll}>
          <Icon name="chevronLeft" size={15} />
          All saved calls
        </button>
      </div>
      {!valid ? (
        <div class="proofs-empty">
          <Icon name="alertCircle" size={26} />
          <p>This address names no post on X.</p>
        </div>
      ) : state.step === 'loading' ? (
        <>
          <p class="sr-only" role="status">
            Loading the saved call…
          </p>
          {/** The placeholder is the grid's only child, so it sits where the card will, in the middle. */}
          <div class="proof-grid" aria-busy="true">
            <div class="proof-card placeholder" />
          </div>
        </>
      ) : state.step === 'failed' ? (
        <div class="proofs-empty">
          <Icon name="alertCircle" size={26} />
          <p>The saved call could not be loaded.</p>
          <button type="button" class="button outline" onClick={load}>
            Try again
          </button>
        </div>
      ) : state.proofs === null ? (
        <div class="proofs-empty">
          <Icon name="bookmark" size={26} />
          <p>No call from this post is saved</p>
        </div>
      ) : state.proofs.length === 0 ? (
        <div class="proofs-empty">
          <Icon name="alertCircle" size={26} />
          <p>This post’s saved call could not be shown.</p>
        </div>
      ) : (
        <div class="proof-grid">
          {state.proofs.map((proof) => (
            <ProofCard key={`${proof.postId}:${proof.mint}`} proof={proof} />
          ))}
        </div>
      )}
    </>
  );
}

type PagesState = { step: 'loading' } | { step: 'failed' } | { step: 'ready'; page: ProofList; index: number; turning: boolean; turnFailed: boolean };

/** Every saved call, newest first, a page at a time. */
function ProofPages() {
  const [state, setState] = useState<PagesState>({ step: 'loading' });
  /** The `before` of each page reached so far, page 1 first; the API pages by a cursor, so a page is reached from the one before it. */
  const cursors = useRef<Array<number | null>>([null]);
  const top = useRef<HTMLDivElement>(null);

  const load = () => {
    cursors.current = [null];
    setState({ step: 'loading' });
    fetchProofs(null)
      .then((page) => {
        cursors.current[1] = page.nextBefore;
        setState({ step: 'ready', page, index: 0, turning: false, turnFailed: false });
      })
      .catch(() => setState({ step: 'failed' }));
  };
  useEffect(load, []);

  const turn = (index: number) => {
    if (state.step !== 'ready' || state.turning) return;
    const shown = state;
    setState({ ...shown, turning: true, turnFailed: false });
    fetchProofs(cursors.current[index] ?? null)
      .then((page) => {
        cursors.current[index + 1] = page.nextBefore;
        setState({ step: 'ready', page, index, turning: false, turnFailed: false });
        /** A new page starts at its first card, so the list's top comes back into view when it was scrolled past. */
        if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: 'start' });
      })
      .catch(() => setState({ ...shown, turning: false, turnFailed: true }));
  };

  /** The count of pages follows what the pager can reach: the last page once Older has none after it, else at least one more, since
  `total` can change between pages. */
  const pages = state.step !== 'ready' ? 1 : state.page.nextBefore === null ? state.index + 1 : Math.max(Math.ceil(state.page.total / PROOFS_PER_PAGE), state.index + 2);
  const newerOff = state.step !== 'ready' || state.turning || state.index === 0;
  const olderOff = state.step !== 'ready' || state.turning || state.page.nextBefore === null;

  return (
    <div ref={top}>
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
      {state.step === 'ready' && state.page.total === 0 && (
        <div class="proofs-empty">
          <Icon name="bookmark" size={26} />
          <p>No calls saved yet</p>
        </div>
      )}
      {state.step === 'ready' && state.page.total > 0 && (
        <>
          {/** A page whose every record was unreadable says so in place of its cards, and keeps the pager. */}
          {state.page.proofs.length ? (
            <div class="proof-grid" aria-busy={state.turning}>
              {state.page.proofs.map((proof) => (
                <ProofCard key={`${proof.postId}:${proof.mint}`} proof={proof} />
              ))}
            </div>
          ) : (
            <div class="proofs-empty">
              <Icon name="alertCircle" size={26} />
              <p>The saved calls on this page could not be shown.</p>
            </div>
          )}
          {pages > 1 && (
            <nav class="proofs-pager" aria-label="Pages of saved calls">
              {/** aria-disabled, not disabled, so the pressed button keeps keyboard focus when it reaches the first or last page. */}
              <button type="button" class="button outline" aria-disabled={newerOff} onClick={() => !newerOff && turn(state.index - 1)}>
                <Icon name="chevronLeft" size={15} />
                Newer
              </button>
              <span class="proofs-page" role="status">
                {state.turnFailed ? 'Could not load that page.' : state.turning ? 'Loading…' : `Page ${state.index + 1} of ${pages}`}
              </span>
              <button type="button" class="button outline" aria-disabled={olderOff} onClick={() => !olderOff && turn(state.index + 1)}>
                Older
                <Icon name="chevronRight" size={15} />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
