import { randomBytes } from 'node:crypto';

import { PROOFS_PER_PAGE, type ProofList, type SavedPost, type SavedProof, type TokenCheckError, type TokenCheckRequestItem } from '@xglance/shared/api';

import { UpstreamError, type CoinGecko } from '../coingecko/client.ts';
import { OverLimitError } from '../limits.ts';
import { nowSeconds } from '../time.ts';
import { buildTokenCheck } from '../token-check/build.ts';
import { fetchEmbeddedPost, postNames } from '../x/post-embed.ts';
import { postPriceCardMints } from '../x/post-page.ts';
import { postPresence } from '../x/post-presence.ts';
import type { DevnetAttestations } from './attestation.ts';
import { attestedFields, encodeRecord, fingerprint } from './record.ts';
import type { SaveRow, SaveStore } from './store.ts';

const SALT_BYTES = 32;
/** A post's presence on X is checked again, when proofs are read, once its last check is 30 minutes old; FxTwitter is asked
about a few posts at a time. A check that could not tell is tried again after 5 minutes, not on every read. */
const PRESENCE_TTL_S = 30 * 60;
const PRESENCE_RETRY_S = 5 * 60;
const PRESENCE_CHECKS_AT_ONCE = 4;
/** How long a page of proofs waits for presence checks; slower checks finish in the background for the next read. */
const PRESENCE_WAIT_MS = 4000;
/** How long a save request waits before it answers: `pending` once the save is stored, or 503 busy while the post is still
being read and checked. The save goes on either way, and the answer stays under the extension's 25-second request timeout. */
const ANSWER_WITHIN_MS = 18_000;
/** A confirmed attestation changes only when devnet is reset, so a match is trusted this long, and repeated lookups of a saved
post do not each read devnet. */
const MATCH_TTL_S = 60;

/** Why a post cannot be saved. `post-not-found`: X shows no public post with that ID. `author-mismatch`: the post is by someone
other than the handle sent. `token-not-in-post`: neither the post's text nor its links name the token, and no price card read
from x.com does; a page that cannot be read counts as none. `upstream-busy` also means nothing was stored within
ANSWER_WITHIN_MS. The rest are the token check's own errors. */
export class SaveError extends Error {
  readonly code: 'post-not-found' | 'author-mismatch' | 'token-not-in-post' | TokenCheckError;

  constructor(code: SaveError['code']) {
    super(code);
    this.code = code;
  }
}

/** What saving needs from the request that starts it. `countSave` counts a new save against the caller's daily saves, and
`giveBackSave` returns it when nothing was stored. */
interface SaveContext {
  cg: CoinGecko;
  countSave: () => Promise<void>;
  giveBackSave: () => Promise<void>;
}

const toSavedPost = (row: SaveRow, status: SavedPost['status']): SavedPost => ({ postId: row.postId, mint: row.mint, status, address: row.address, signature: row.signature, savedAt: row.savedAt });
const keyOf = (postId: string, mint: string) => `${postId}:${mint}`;

/** Whether a failed save was refused for the caller who started it rather than for the post. */
const isCallersOwn = (e: unknown) => (e instanceof OverLimitError && e.code === 'rate-limited') || (e instanceof SaveError && e.code === 'author-mismatch');

/** Saved token checks: each kept in the store and attested on Solana devnet, at most once per post and token. */
export class Saves {
  private readonly store: SaveStore;
  private readonly chain: DevnetAttestations;
  /** Saves being written now; a second request for the same post and token waits for the first. */
  private readonly running = new Map<string, Promise<void>>();
  /** Saves whose late failure is already set to be logged, so it is logged once. */
  private readonly watched = new WeakSet<Promise<void>>();
  /** Presence checks running now; a second page read for the same post waits for the first. */
  private readonly checking = new Map<string, Promise<void>>();
  /** When each post's presence was last asked about, kept only until a check answers, so a check that could not tell waits
  PRESENCE_RETRY_S. */
  private readonly presenceTriedAt = new Map<string, number>();
  /** When each saved attestation last matched on Solana, so lookups of a saved post read devnet at most once per MATCH_TTL_S;
  one entry at most per stored save. */
  private readonly verifiedAt = new Map<string, number>();

  constructor(store: SaveStore, chain: DevnetAttestations) {
    this.store = store;
    this.chain = chain;
  }

  /** Saves the token check of one post, or finishes a save that was cut short. Answers `pending` when Solana has not confirmed
  it within ANSWER_WITHIN_MS. */
  async save(item: TokenCheckRequestItem, context: SaveContext): Promise<SavedPost> {
    const key = keyOf(item.postId, item.mint);
    const joined = this.running.get(key);
    /** A refusal that belongs to whoever started the save, such as their used-up daily saves or a wrong handle, is not this
    caller's, so this caller then tries with its own. */
    const task = joined
      ? joined.catch((e: unknown) => (isCallersOwn(e) ? (this.running.get(key) ?? this.start(key, item, context)) : Promise.reject(e)))
      : this.start(key, item, context);
    let timer: NodeJS.Timeout | undefined;
    const finished = await Promise.race([task.then(() => true), new Promise<false>((resolve) => (timer = setTimeout(resolve, ANSWER_WITHIN_MS, false)))]).finally(() => clearTimeout(timer));
    /** No request is left to report a failure after this one answers `pending`, so it goes to the log, once for each save
    however many callers joined it. */
    const save = joined ?? task;
    if (!finished && !this.watched.has(save)) {
      this.watched.add(save);
      task.catch((e: unknown) => console.error(`save failed after answering ${key}: ${JSON.stringify(String(e).slice(0, 160))}`));
    }
    const row = this.store.get(item.postId, item.mint);
    /** Still reading the post or checking the token after ANSWER_WITHIN_MS: nothing is stored to answer with, so the caller is
    told to retry; asking again then finds the save. */
    if (!row) throw new SaveError('upstream-busy');
    return toSavedPost(row, row.confirmedAt !== null ? 'saved' : 'pending');
  }

  private start(key: string, item: TokenCheckRequestItem, context: SaveContext): Promise<void> {
    const task = this.run(item, context).finally(() => this.running.delete(key));
    /** A save that outlives its request still ends in a handled promise. */
    task.catch(() => undefined);
    this.running.set(key, task);
    return task;
  }

  private async run(item: TokenCheckRequestItem, context: SaveContext): Promise<void> {
    let row = this.store.get(item.postId, item.mint);
    if (!row) {
      /** Checked before the save is counted or stored, so a key low on SOL uses no one's daily saves. */
      await this.chain.assertWritable();
      await context.countSave();
      row = await this.create(item, context).catch(async (e: unknown) => {
        await context.giveBackSave();
        throw e;
      });
    }
    if (row.confirmedAt === null) await this.land(row);
  }

  /** Reads the post from X and checks the token, then stores the record with a new salt, before anything is sent. */
  private async create(item: TokenCheckRequestItem, context: SaveContext): Promise<SaveRow> {
    const post = await fetchEmbeddedPost(item.postId);
    if (!post) throw new SaveError('post-not-found');
    if (post.handle.toLowerCase() !== item.handle.toLowerCase()) throw new SaveError('author-mismatch');
    if (!postNames(post, item.mint) && !(await postPriceCardMints(post.handle, item.postId)).includes(item.mint)) throw new SaveError('token-not-in-post');
    /** A used-up limit (OverLimitError) is passed on as it is, so the caller hears whether it was theirs or everyone's. */
    const result = await buildTokenCheck(context.cg, { ...item, handle: post.handle }, nowSeconds()).catch((e: unknown) => {
      throw e instanceof UpstreamError ? new SaveError(e.code) : e;
    });
    if ('error' in result) throw new SaveError(result.error);
    const record = encodeRecord(post, item.postId, result.check);
    const salt = randomBytes(SALT_BYTES);
    this.store.insert({ postId: item.postId, mint: item.mint, salt, record, address: await this.chain.address(fingerprint(salt, record)), savedAt: nowSeconds() });
    return this.store.get(item.postId, item.mint)!;
  }

  /** Confirms a stored save on Solana: waits for a transaction that may still land, else sends a new one. */
  private async land(row: SaveRow): Promise<void> {
    const confirm = () => this.store.confirm(row.postId, row.mint, nowSeconds());
    const state = await this.lastSendState(row);
    /** `pending` comes only from a row whose signature and block height are both stored. */
    if (state === 'confirmed' || (state === 'pending' && (await this.chain.wait(row.signature!, row.lastValidBlockHeight!)) === 'confirmed')) return confirm();
    /** The attestation may have landed from a transaction whose signature was never stored. */
    if (await this.chain.exists(row.address)) return this.confirmFound(row);
    const written = await this.chain.write(fingerprint(row.salt, row.record), attestedFields(row.record), (sent) => this.store.setSent(row.postId, row.mint, sent));
    if (written !== 'confirmed') throw new Error(`attestation transaction ${written}`);
    confirm();
  }

  /** Confirms a save whose attestation is on Solana although its stored transaction did not land, storing the one that did. */
  private async confirmFound(row: SaveRow): Promise<void> {
    this.store.confirm(row.postId, row.mint, nowSeconds(), await this.chain.creatingSignature(row.address));
  }

  /** Where the last transaction sent for a save is; null when none was sent. */
  private lastSendState(row: SaveRow) {
    return row.signature && row.lastValidBlockHeight !== null ? this.chain.sendState(row.signature, row.lastValidBlockHeight) : Promise.resolve(null);
  }

  /** One page of confirmed saves as public proofs, newest first. */
  async proofs(before: number | null, prices: (mints: string[]) => Promise<Map<string, number>>): Promise<ProofList> {
    const rows = this.store.listConfirmed(before, PROOFS_PER_PAGE + 1);
    const page = rows.slice(0, PROOFS_PER_PAGE);
    return { proofs: await this.toProofs(page, prices), nextBefore: rows.length > PROOFS_PER_PAGE ? page.at(-1)!.seq : null, total: this.store.countConfirmed() };
  }

  /** The public proofs of one post, one per token it names; empty when none of its saves is confirmed. */
  proofsOfPost(postId: string, prices: (mints: string[]) => Promise<Map<string, number>>): Promise<SavedProof[]> {
    return this.toProofs(this.store.listConfirmedForPost(postId), prices);
  }

  /** Confirmed saves as public proofs. Each post's presence on X is checked again when its last check is older than PRESENCE_TTL_S;
  `prices` gives the tokens' prices now, and a failure there leaves them null. */
  private async toProofs(page: SaveRow[], prices: (mints: string[]) => Promise<Map<string, number>>): Promise<SavedProof[]> {
    /** The refresh may outlive the answer, so its failure is logged here rather than left unhandled. */
    const refresh = this.refreshPresence([...new Set(page.map((row) => row.postId))]).catch((e: unknown) => console.error(`presence refresh failed: ${JSON.stringify(String(e).slice(0, 160))}`));
    let timer: NodeJS.Timeout | undefined;
    const [priceNow] = await Promise.all([
      page.length ? prices([...new Set(page.map((row) => row.mint))]).catch(() => new Map<string, number>()) : new Map<string, number>(),
      Promise.race([refresh, new Promise<void>((resolve) => (timer = setTimeout(resolve, PRESENCE_WAIT_MS)))]).finally(() => clearTimeout(timer)),
    ]);
    return page.map((row): SavedProof => {
      const presence = this.store.presence(row.postId);
      return {
        postId: row.postId,
        mint: row.mint,
        record: Buffer.from(row.record).toString('base64'),
        /** Published so anyone can recompute the attestation's nonce from salt and record; unconfirmed saves are not listed. */
        salt: Buffer.from(row.salt).toString('base64'),
        address: row.address,
        /** Every confirmed save has its transaction: the one it sent, or the one `confirmFound` read from Solana. */
        signature: row.signature!,
        savedAt: row.savedAt,
        presence: presence?.presence ?? 'unknown',
        missingSince: presence?.missingSince ?? null,
        priceNowUsd: priceNow.get(row.mint) ?? null,
      };
    });
  }

  /** Checks again, a few at a time, each post whose presence is unknown or older than PRESENCE_TTL_S and not asked about in the
  last PRESENCE_RETRY_S. A check that could not tell changes nothing; the first check that finds a post gone sets `missingSince`,
  and any other answer clears it. */
  private async refreshPresence(postIds: string[]): Promise<void> {
    const now = nowSeconds();
    const stale = postIds.filter((postId) => (this.store.presence(postId)?.checkedAt ?? 0) < now - PRESENCE_TTL_S && (this.presenceTriedAt.get(postId) ?? 0) < now - PRESENCE_RETRY_S);
    for (let i = 0; i < stale.length; i += PRESENCE_CHECKS_AT_ONCE) {
      await Promise.all(
        stale.slice(i, i + PRESENCE_CHECKS_AT_ONCE).map((postId) => {
          let check = this.checking.get(postId);
          if (!check) {
            this.presenceTriedAt.set(postId, nowSeconds());
            check = postPresence(postId)
              .then((presence) => {
                if (!presence) return;
                /** The stored check time now holds this post back, so only posts whose check could not tell stay here. */
                this.presenceTriedAt.delete(postId);
                const missingSince = presence === 'not-on-x' ? (this.store.presence(postId)?.missingSince ?? nowSeconds()) : null;
                this.store.setPresence(postId, { presence, checkedAt: nowSeconds(), missingSince });
              })
              .finally(() => this.checking.delete(postId));
            this.checking.set(postId, check);
          }
          return check;
        }),
      );
    }
  }

  /** A saved post as Solana shows it now: `saved` when the attestation matches the stored record, else `unverified`; `pending`
  while a transaction is being written or may still land. Null when the post was never saved, or its save was cut short and no
  transaction can land any more, so saving it again finishes it. */
  async find(postId: string, mint: string): Promise<SavedPost | null> {
    const row = this.store.get(postId, mint);
    if (!row) return null;
    if (row.confirmedAt === null) {
      if (this.running.has(keyOf(postId, mint))) return toSavedPost(row, 'pending');
      const state = await this.lastSendState(row);
      if (state === 'pending') return toSavedPost(row, 'pending');
      if (state === 'confirmed') this.store.confirm(postId, mint, nowSeconds());
      else if (await this.chain.exists(row.address)) await this.confirmFound(row);
      else return null;
    }
    let verified = (this.verifiedAt.get(row.address) ?? 0) > nowSeconds() - MATCH_TTL_S;
    if (!verified) {
      verified = await this.chain.matches(row.address, fingerprint(row.salt, row.record), attestedFields(row.record));
      if (verified) this.verifiedAt.set(row.address, nowSeconds());
      else this.verifiedAt.delete(row.address);
    }
    return toSavedPost(this.store.get(postId, mint)!, verified ? 'saved' : 'unverified');
  }
}
