import type { PostPresence, PostProofs, ProofList, SavedProof, SaveRecord } from '@xglance/shared/api';
import { VERDICT } from '@xglance/shared/verdict';
import { isPostId, POST_ID_PATTERN } from '@xglance/shared/x-post';

import { API_BASE } from './config';

const PRESENCES = new Set<PostPresence>(['on-x', 'not-on-x', 'protected', 'unknown']);

const TIMEOUT_MS = 20_000;
/** The API's salts are 32 random bytes. */
const SALT_BYTES = 32;

/** One page of public proofs, newest first; `before` is the previous page's `nextBefore`. A proof a card cannot draw is left out,
so one bad proof never breaks the list. */
export async function fetchProofs(before: number | null): Promise<ProofList> {
  const res = await fetch(`${API_BASE}/v1/proofs${before === null ? '' : `?before=${before}`}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`XGlance API answered ${res.status}`);
  const page = (await res.json()) as ProofList;
  return { ...page, proofs: page.proofs.filter(isReadable) };
}

/** The proofs of one post, one per token it names; null when no call from the post is saved, and empty when its saved calls
cannot be drawn. */
export async function fetchPostProofs(postId: string): Promise<SavedProof[] | null> {
  const res = await fetch(`${API_BASE}/v1/proofs/${encodeURIComponent(postId)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`XGlance API answered ${res.status}`);
  return ((await res.json()) as PostProofs).proofs.filter(isReadable);
}

/** The query parameter that names the post whose proofs the proofs page shows. */
export const POST_PARAM = 'post';

/** The address of a post's proofs on this site. */
export const proofPath = (postId: string) => `/proofs/?${POST_PARAM}=${postId}`;

const POST_IN_LINK = new RegExp(`(?:/status(?:es)?/|[?&]${POST_PARAM}=)(${POST_ID_PATTERN})(?!\\d)`);

/** The post ID in what someone pasted: the ID itself, a link to the post on X or twitter.com, or a link to its proofs here;
null for anything else. */
export function postIdFromLink(text: string): string | null {
  const trimmed = text.trim();
  if (isPostId(trimmed)) return trimmed;
  return trimmed.match(POST_IN_LINK)?.[1] ?? null;
}

/** atob returns one character per byte (codes 0 to 255), so each character's code is that byte. */
export const base64Bytes = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** The saved record a proof carries, read from its exact bytes. */
export const readRecord = (proof: SavedProof) => JSON.parse(new TextDecoder().decode(base64Bytes(proof.record))) as SaveRecord;

const isNumberOrNull = (value: unknown) => value === null || typeof value === 'number';

/** Whether a proof has every field a proof card and the check against Solana read, with the types they expect, and its record
decodes with a verdict the check can compare. */
function isReadable(proof: SavedProof): boolean {
  try {
    if (![proof.postId, proof.mint, proof.record, proof.salt, proof.address, proof.signature].every((value) => typeof value === 'string')) return false;
    if (typeof proof.savedAt !== 'number' || !isNumberOrNull(proof.missingSince) || !isNumberOrNull(proof.priceNowUsd)) return false;
    const { postId, handle, name, text, mint, symbol, verdict, priceAtPostUsd, postedAt } = readRecord(proof);
    return (
      [postId, handle, name, text, mint, symbol, verdict, priceAtPostUsd].every((value) => typeof value === 'string') &&
      typeof postedAt === 'number' &&
      Object.hasOwn(VERDICT, verdict) &&
      PRESENCES.has(proof.presence) &&
      base64Bytes(proof.salt).length === SALT_BYTES
    );
  } catch {
    return false;
  }
}

/** A proof as a file anyone can keep and check later: the record and salt, and where they are on Solana. */
export function proofFile(proof: SavedProof): Blob {
  const { postId, mint, record, salt, address, signature } = proof;
  return new Blob([JSON.stringify({ network: 'solana-devnet', postId, mint, record, salt, attestation: address, transaction: signature }, null, 2)], { type: 'application/json' });
}
