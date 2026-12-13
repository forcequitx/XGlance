import { createHash } from 'node:crypto';

import type { SaveRecord, TokenCheck } from '@xglance/shared/api';

import type { EmbeddedPost } from '../x/post-embed.ts';

/** The record's fields that are written on Solana in plain form. The names and order match the attestation schema. */
export interface AttestedFields {
  token: string;
  verdict: string;
  price_at_post_usd: string;
}

/** Up to 10 significant digits, never in exponent form, so a price such as 1.23e-7 reads 0.000000123. */
const priceFormat = new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits: 10 });

/** The record as UTF-8 JSON, its keys always in the same order. */
export function encodeRecord(post: EmbeddedPost, postId: string, check: TokenCheck): Uint8Array {
  const record: SaveRecord = {
    version: 1,
    postId,
    handle: post.handle,
    name: post.name,
    text: post.text,
    postedAt: check.postedAt,
    mint: check.token.mint,
    symbol: check.token.symbol,
    verdict: check.origin.verdict,
    priceAtPostUsd: check.price.atPost === null ? '' : priceFormat.format(check.price.atPost),
    checkedAt: check.checkedAt,
  };
  return new TextEncoder().encode(JSON.stringify(record));
}

/** The attested fields, read back from the stored bytes, so they always match the record that was fingerprinted. */
export function attestedFields(record: Uint8Array): AttestedFields {
  const { mint, verdict, priceAtPostUsd } = JSON.parse(new TextDecoder().decode(record)) as SaveRecord;
  return { token: mint, verdict, price_at_post_usd: priceAtPostUsd };
}

/** SHA-256 of the salt followed by the record. It is the attestation's nonce, so it also sets the attestation's address. The salt
stays on the server until the save is confirmed; `/v1/proofs` then publishes it, so anyone can recompute the nonce. */
export const fingerprint = (salt: Uint8Array, record: Uint8Array): Uint8Array => createHash('sha256').update(salt).update(record).digest();
