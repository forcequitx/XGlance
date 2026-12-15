import type { SavedProof } from '@xglance/shared/api';
import { formatShortAddress, formatUtcTime } from '@xglance/shared/format';
import { decodeBase58, encodeBase58, isSolanaAddress } from '@xglance/shared/solana';

import { ATTESTATION_PROGRAM, DEVNET_RPC, XGLANCE_CREDENTIAL, XGLANCE_SCHEMA, XGLANCE_SIGNER } from './config';
import { base64Bytes, readRecord } from './proofs';

const RPC_TIMEOUT_MS = 15_000;
/** The Attestation Service's CreateAttestation instruction: its first data byte, and the attestation's place among its accounts
(payer, authority, credential, schema, attestation, system program). */
const CREATE_ATTESTATION = 6;
const CREATED_ACCOUNT_INDEX = 4;
const SIGNATURE_BYTES = 64;

/** The steps of checking a proof against Solana, in the order they are run and shown. */
export const CHECK_STEPS = ['Attestation on Solana', 'Fingerprint matches', 'Signed by XGlance', 'Token, verdict and price match', 'Written on Solana'] as const;

/** One step of checking a proof against Solana. */
interface CheckResult {
  label: string;
  passed: boolean;
  detail: string;
}

export interface Verification {
  checks: CheckResult[];
  passed: boolean;
  /** When Solana recorded the save, from the block time of the transaction that created the attestation; null when no such
  transaction was found or Solana keeps no block time for it. */
  writtenAt: number | null;
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(DEVNET_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => null)) as { result?: T; error?: { message?: string } } | null;
  if (!res.ok || !body || body.error) throw new Error(body?.error?.message ?? `Solana devnet answered ${res.status}`);
  return body.result as T;
}

interface AccountInfo {
  value: { owner: string; data: [string, string] } | null;
}

interface TransactionInfo {
  blockTime: number | null;
  meta: { err: unknown } | null;
  transaction: { message: { accountKeys: string[]; instructions: Array<{ programIdIndex: number; accounts: number[]; data: string }> } };
}

/** Whether a transaction is XGlance's signer paying for the creation of the attestation at `address`. A transaction that only
mentions the address, such as a transfer to it before it existed, does not count, so its block time cannot pass as the save's. */
function createsAttestation({ transaction: { message } }: TransactionInfo, address: string): boolean {
  const keys = message.accountKeys;
  return (
    keys[0] === XGLANCE_SIGNER &&
    message.instructions.some((ix) => keys[ix.programIdIndex] === ATTESTATION_PROGRAM && decodeBase58(ix.data)?.[0] === CREATE_ATTESTATION && keys[ix.accounts[CREATED_ACCOUNT_INDEX]!] === address)
  );
}

/** A Solana Attestation Service attestation as laid out in its account: a 1-byte discriminator; nonce, credential and schema,
32 bytes each; the data with a 4-byte little-endian length; the signer, 32 bytes; the expiry, 8 bytes; a token account. XGlance's
schema data is three UTF-8 strings, each with a 4-byte little-endian length. */
function readAttestation(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 1;
  const take = (length: number) => {
    if (at + length > bytes.length) throw new Error('The account is shorter than an attestation');
    at += length;
    return bytes.subarray(at - length, at);
  };
  const address = () => encodeBase58(take(32));
  const u32 = () => (take(4), view.getUint32(at - 4, true));
  const i64 = () => (take(8), view.getBigInt64(at - 8, true));
  const nonce = address();
  const credential = address();
  const schema = address();
  const data = take(u32());
  const signer = address();
  const expiry = i64();
  const fields: string[] = [];
  const dataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 0; i < data.length; ) {
    const size = dataView.getUint32(i, true);
    fields.push(new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(i + 4, i + 4 + size)));
    i += 4 + size;
  }
  return { nonce, credential, schema, signer, expiry, fields };
}

/** Null when the account's bytes are not an attestation, so a malformed account fails the checks instead of reading as an RPC error. */
function tryReadAttestation(base64: string) {
  try {
    return readAttestation(base64Bytes(base64));
  } catch {
    return null;
  }
}

/** What each step says when it passes, which is as long as anything it can say; a proof card reserves room for it before a
check runs, so the card keeps one size. `writtenAt` is null when Solana keeps no block time for the transaction. */
export function passingDetails(proof: SavedProof, fingerprint: string, writtenAt: number | null): string[] {
  return [
    `Account ${formatShortAddress(proof.address)} on devnet belongs to the Solana Attestation Service.`,
    `SHA-256 of the salt and the record is ${formatShortAddress(fingerprint)}; the attestation holds ${formatShortAddress(fingerprint)}.`,
    `Signed by ${formatShortAddress(XGLANCE_SIGNER)} under the XGlance credential and post-check schema, with no expiry.`,
    'The token, verdict and price at the post on Solana are the ones in the record.',
    `Transaction ${formatShortAddress(proof.signature)} created it${writtenAt === null ? '' : ` on ${formatUtcTime(writtenAt)} UTC`}.`,
  ];
}

/** Checks a proof in this browser against Solana devnet: the fingerprint of its salt and record, the attestation's signer,
credential and schema, its fields, and the transaction that created it. The proof comes from XGlance's API, but its fingerprint,
signer and fields are compared with what devnet holds, so an altered record or salt fails. */
export async function verifyProof(proof: SavedProof): Promise<Verification> {
  const record = readRecord(proof);
  const salt = base64Bytes(proof.salt);
  const recordBytes = base64Bytes(proof.record);
  const joined = new Uint8Array(salt.length + recordBytes.length);
  joined.set(salt);
  joined.set(recordBytes, salt.length);
  const fingerprint = encodeBase58(new Uint8Array(await crypto.subtle.digest('SHA-256', joined)));
  /** The RPC refuses a malformed address or signature with an error, which would read as no answer; such a proof is not looked up
  and fails the checks. The API writes version 1 transactions, which the RPC returns only when asked for at least version 1. */
  const [info, transaction] = await Promise.all([
    isSolanaAddress(proof.address) ? rpc<AccountInfo>('getAccountInfo', [proof.address, { encoding: 'base64', commitment: 'confirmed' }]) : { value: null },
    decodeBase58(proof.signature)?.length === SIGNATURE_BYTES
      ? rpc<TransactionInfo | null>('getTransaction', [proof.signature, { encoding: 'json', commitment: 'confirmed', maxSupportedTransactionVersion: 1 }])
      : null,
  ]);

  const landed = transaction !== null && transaction.meta?.err === null && createsAttestation(transaction, proof.address);
  const writtenAt = landed ? transaction.blockTime : null;
  const passDetails = passingDetails(proof, fingerprint, writtenAt);

  const checks: CheckResult[] = [];
  const found = info.value?.owner === ATTESTATION_PROGRAM;
  checks.push({
    label: CHECK_STEPS[0],
    passed: found,
    detail: found ? passDetails[0]! : `No attestation is at ${formatShortAddress(proof.address)} on devnet.`,
  });
  const attestation = found ? tryReadAttestation(info.value!.data[0]) : null;
  const fingerprintMatches = attestation?.nonce === fingerprint;
  checks.push({
    label: CHECK_STEPS[1],
    passed: fingerprintMatches,
    detail: fingerprintMatches ? passDetails[1]! : `SHA-256 of the salt and the record is ${formatShortAddress(fingerprint)}${attestation ? `; the attestation holds ${formatShortAddress(attestation.nonce)}` : ''}.`,
  });
  /** No signature to check here: the account is owned by the Attestation Service program, which creates one only when the
  credential's authorised signer signs, so the signer field it holds is the one that signed. */
  const signed = attestation?.signer === XGLANCE_SIGNER && attestation.credential === XGLANCE_CREDENTIAL && attestation.schema === XGLANCE_SCHEMA && attestation.expiry === 0n;
  checks.push({
    label: CHECK_STEPS[2],
    passed: signed,
    detail: signed ? passDetails[2]! : 'The signer, credential or schema is not XGlance’s.',
  });
  const [token, verdict, price] = attestation?.fields ?? [];
  /** The record's post and token must also be the ones the proof is listed under. */
  const fieldsMatch = token === record.mint && verdict === record.verdict && price === record.priceAtPostUsd && record.postId === proof.postId && record.mint === proof.mint;
  checks.push({
    label: CHECK_STEPS[3],
    passed: fieldsMatch,
    detail: fieldsMatch ? passDetails[3]! : 'The token, verdict or price on Solana differs from the record.',
  });
  checks.push({
    label: CHECK_STEPS[4],
    passed: landed,
    detail: landed ? passDetails[4]! : 'No transaction by XGlance that created it was found.',
  });
  return { checks, passed: checks.every((check) => check.passed), writtenAt };
}
