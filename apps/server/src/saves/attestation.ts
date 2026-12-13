import {
  deserializeAttestationData,
  fetchMaybeAttestation,
  fetchMaybeCredential,
  fetchMaybeSchema,
  findAttestationPda,
  findCredentialPda,
  findSchemaPda,
  getCreateAttestationInstruction,
  getCreateCredentialInstruction,
  getCreateSchemaInstruction,
  SchemaDataType,
  serializeAttestationData,
  SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS,
  type Schema,
} from '@solana/attestation';
import {
  appendTransactionMessageInstructions,
  assertIsTransactionWithBlockhashLifetime,
  assertIsTransactionWithinSizeLimit,
  createDefaultRpcTransport,
  createKeyPairSignerFromBytes,
  createSolanaRpcFromTransport,
  createTransactionMessage,
  estimateAndSetResourceLimitsFactory,
  estimateResourceLimitsFactory,
  fillTransactionMessageProvisoryResourceLimits,
  getAddressDecoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  isSolanaError,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signature as toSignature,
  signTransactionMessageWithSigners,
  SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE,
  type Address,
  type Instruction,
  type KeyPairSigner,
} from '@solana/kit';

import { MIN_SAVE_BALANCE_LAMPORTS } from '../config.ts';
import type { AttestedFields } from './record.ts';

/** Devnet's genesis block hash. Nothing is sent to a cluster with another one, so a wrong RPC address can never spend real SOL. */
const DEVNET_GENESIS_HASH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';

/** The credential and schema every saved post is attested under; the schema's address is fixed by its name and version 1, so a
change to its fields needs a new name. */
const CREDENTIAL_NAME = 'XGlance';
const SCHEMA_NAME = 'xglance-post-check';
const SCHEMA_VERSION = 1;
/** Written on chain with the schema and never compared after. "Only XGlance keeps" holds until a save is confirmed, when
`/v1/proofs` publishes its salt. */
const SCHEMA_DESCRIPTION = 'An XGlance token check of a post on X. The nonce is SHA-256 of a salt that only XGlance keeps and the saved record.';
const SCHEMA_FIELDS: Array<keyof AttestedFields> = ['token', 'verdict', 'price_at_post_usd'];
const SCHEMA_LAYOUT = [SchemaDataType.String, SchemaDataType.String, SchemaDataType.String];

const CONFIRM_POLL_MS = 1500;
/** The data limit is rounded up to whole 32 KiB pages, which is how the runtime charges for it, and compute gets a fifth more
than the simulation used. */
const DATA_PAGE_BYTES = 32 * 1024;
const COMPUTE_MARGIN = 1.2;

/** Every RPC call gives up after this long, so a stalled RPC cannot hold a save, or the one-time setup, open for ever. */
const RPC_TIMEOUT_MS = 10_000;

function rpcWithTimeout(url: string) {
  const transport = createDefaultRpcTransport({ url });
  const timed: typeof transport = (request) => transport({ ...request, signal: request.signal ? AbortSignal.any([request.signal, AbortSignal.timeout(RPC_TIMEOUT_MS)]) : AbortSignal.timeout(RPC_TIMEOUT_MS) });
  return createSolanaRpcFromTransport(timed);
}

/** Saving is not possible now: the RPC is not devnet, the devnet key is nearly out of SOL, or XGlance's credential and schema
could not be created or do not match the code. */
export class SavesUnavailableError extends Error {}

/** Where a sent transaction is: confirmed, failed on chain, still able to land, or expired without landing. */
type SendState = 'confirmed' | 'failed' | 'pending' | 'expired';

interface Ready {
  signer: KeyPairSigner;
  credential: Address;
  schema: Address;
  schemaData: Schema;
}

/** Attestations of saved posts on Solana devnet, under XGlance's credential and schema, all signed and paid for by the devnet key. */
export class DevnetAttestations {
  private readonly rpc: ReturnType<typeof rpcWithTimeout>;
  private readonly keypair: Uint8Array;
  private signer: Promise<KeyPairSigner> | null = null;
  private ready: Promise<Ready> | null = null;
  private schemaData: Schema | null = null;

  constructor(rpcUrl: string, keypair: Uint8Array) {
    this.rpc = rpcWithTimeout(rpcUrl);
    this.keypair = keypair;
  }

  private getSigner(): Promise<KeyPairSigner> {
    this.signer ??= createKeyPairSignerFromBytes(this.keypair);
    return this.signer;
  }

  /** The devnet key's public address, which pays for saves and is the attestations' signer. */
  async keyAddress(): Promise<string> {
    return (await this.getSigner()).address;
  }

  private async addresses(): Promise<{ signer: KeyPairSigner; credential: Address; schema: Address }> {
    const signer = await this.getSigner();
    const [credential] = await findCredentialPda({ authority: signer.address, name: CREDENTIAL_NAME });
    const [schema] = await findSchemaPda({ credential, name: SCHEMA_NAME, version: SCHEMA_VERSION });
    return { signer, credential, schema };
  }

  /** The attestation account a fingerprint gives; it needs no RPC call. */
  async address(nonce: Uint8Array): Promise<string> {
    const { credential, schema } = await this.addresses();
    const [attestation] = await findAttestationPda({ credential, schema, nonce: getAddressDecoder().decode(nonce) });
    return attestation;
  }

  /** Creates the credential and schema the first time, once the caller has checked the cluster is devnet; a failure is tried
  again next time. */
  private prepare(): Promise<Ready> {
    this.ready ??= this.load().catch((e: unknown) => {
      this.ready = null;
      throw e;
    });
    return this.ready;
  }

  private async assertDevnet(): Promise<void> {
    const genesis = await this.rpc.getGenesisHash().send();
    if (genesis !== DEVNET_GENESIS_HASH) throw new SavesUnavailableError('The Solana RPC is not devnet');
  }

  private async load(): Promise<Ready> {
    const { signer, credential, schema } = await this.addresses();
    const [credentialAccount, schemaAccount] = await Promise.all([fetchMaybeCredential(this.rpc, credential), fetchMaybeSchema(this.rpc, schema)]);
    const setup: Instruction[] = [];
    if (!credentialAccount.exists) setup.push(getCreateCredentialInstruction({ payer: signer, credential, authority: signer, name: CREDENTIAL_NAME, signers: [signer.address] }));
    if (!schemaAccount.exists) {
      setup.push(getCreateSchemaInstruction({ payer: signer, authority: signer, credential, schema, name: SCHEMA_NAME, description: SCHEMA_DESCRIPTION, layout: SCHEMA_LAYOUT, fieldNames: SCHEMA_FIELDS }));
    }
    if (setup.length) {
      const sent = await this.sign(signer, setup);
      if (!(await this.submit(sent.transaction)) || (await this.wait(sent.signature, sent.lastValidBlockHeight)) !== 'confirmed') {
        throw new SavesUnavailableError('Creating the attestation credential and schema failed');
      }
    }
    const schemaData = await this.readSchema(schema);
    if (!schemaData) throw new SavesUnavailableError('The attestation schema is missing');
    return { signer, credential, schema, schemaData };
  }

  /** XGlance's schema as Solana holds it, read once and then kept; null while it does not exist. Throws when the account is not
  the attestation program's or has other fields. */
  private async readSchema(schema: Address): Promise<Schema | null> {
    if (this.schemaData) return this.schemaData;
    const account = await fetchMaybeSchema(this.rpc, schema, { commitment: 'confirmed' });
    if (!account.exists) return null;
    const { layout, fieldNames } = account.data;
    if (account.programAddress !== SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS || fieldNames.join() !== SCHEMA_FIELDS.join() || layout.length !== SCHEMA_LAYOUT.length || layout.some((type, i) => type !== SCHEMA_LAYOUT[i])) {
      throw new SavesUnavailableError('The attestation schema on Solana has other fields');
    }
    this.schemaData = account.data;
    return this.schemaData;
  }

  /** A signed version 1 transaction with its compute and data limits measured by simulation, and the block height after which
  it can no longer land. */
  private async sign(signer: KeyPairSigner, instructions: Instruction[]) {
    const estimate = estimateResourceLimitsFactory({ rpc: this.rpc });
    const estimateWithMargin: typeof estimate = async (message, config) => {
      const limits = await estimate(message, config);
      return { ...limits, computeUnitLimit: Math.ceil(limits.computeUnitLimit * COMPUTE_MARGIN), loadedAccountsDataSizeLimit: Math.ceil((limits.loadedAccountsDataSizeLimit ?? 0) / DATA_PAGE_BYTES) * DATA_PAGE_BYTES };
    };
    const { value: blockhash } = await this.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
    const draft = pipe(
      createTransactionMessage({ version: 1 }),
      (m) => setTransactionMessageFeePayerSigner(signer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(instructions, m),
      (m) => fillTransactionMessageProvisoryResourceLimits(m),
    );
    const message = await estimateAndSetResourceLimitsFactory(estimateWithMargin)(draft, { commitment: 'confirmed' });
    const transaction = await signTransactionMessageWithSigners(message);
    assertIsTransactionWithBlockhashLifetime(transaction);
    assertIsTransactionWithinSizeLimit(transaction);
    return { transaction, signature: getSignatureFromTransaction(transaction), lastValidBlockHeight: Number(blockhash.lastValidBlockHeight) };
  }

  /** Sends a signed transaction. Returns false when the RPC refused it in simulation, so it was never sent; throws when the RPC
  did not answer, as the transaction may then still land. */
  private async submit(transaction: Parameters<typeof getBase64EncodedWireTransaction>[0]): Promise<boolean> {
    try {
      await this.rpc.sendTransaction(getBase64EncodedWireTransaction(transaction), { encoding: 'base64', preflightCommitment: 'confirmed' }).send();
      return true;
    } catch (e) {
      if (!isSolanaError(e, SOLANA_ERROR__JSON_RPC__SERVER_ERROR_SEND_TRANSACTION_PREFLIGHT_FAILURE)) throw e;
      console.warn(`solana refused a transaction in simulation: ${JSON.stringify(String(e.cause ?? e.message).slice(0, 160))}`);
      return false;
    }
  }

  /** Where a sent transaction is now. */
  async sendState(signature: string, lastValidBlockHeight: number): Promise<SendState> {
    const { value } = await this.rpc.getSignatureStatuses([toSignature(signature)]).send();
    const status = value[0];
    if (status?.err) return 'failed';
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return 'confirmed';
    const height = await this.rpc.getBlockHeight({ commitment: 'confirmed' }).send();
    return height > BigInt(lastValidBlockHeight) ? 'expired' : 'pending';
  }

  /** Polls a sent transaction until it confirms, fails or expires. */
  async wait(signature: string, lastValidBlockHeight: number): Promise<Exclude<SendState, 'pending'>> {
    for (;;) {
      const state = await this.sendState(signature, lastValidBlockHeight);
      if (state !== 'pending') return state;
      await new Promise((resolve) => setTimeout(resolve, CONFIRM_POLL_MS));
    }
  }

  /** Throws SavesUnavailableError unless the RPC is devnet and the key holds enough SOL to pay for a save. */
  async assertWritable(): Promise<void> {
    await this.assertDevnet();
    const signer = await this.getSigner();
    const { value: balance } = await this.rpc.getBalance(signer.address, { commitment: 'confirmed' }).send();
    if (balance < MIN_SAVE_BALANCE_LAMPORTS) throw new SavesUnavailableError('The devnet key is low on SOL');
  }

  /** Writes one attestation and waits for it. `onSigned` runs before the transaction is sent and gets null if the RPC then
  refuses it, so the caller can always tell whether a transaction may land. */
  async write(nonce: Uint8Array, fields: AttestedFields, onSigned: (sent: { signature: string; lastValidBlockHeight: number } | null) => void): Promise<Exclude<SendState, 'pending'>> {
    await this.assertWritable();
    const ready = await this.prepare();
    /** The program takes the 32-byte nonce as an address, so the fingerprint is passed in base58. */
    const nonceAddress = getAddressDecoder().decode(nonce);
    const [attestation] = await findAttestationPda({ credential: ready.credential, schema: ready.schema, nonce: nonceAddress });
    const instruction = getCreateAttestationInstruction({
      payer: ready.signer,
      authority: ready.signer,
      credential: ready.credential,
      schema: ready.schema,
      attestation,
      nonce: nonceAddress,
      data: serializeAttestationData(ready.schemaData, { ...fields }),
      /** 0: the attestation never expires. */
      expiry: 0,
    });
    /** Signing simulates the transaction first, so a credential or schema kept in memory that is gone, as after a devnet reset,
    fails here or in the RPC's own simulation; either way the next save reads and creates them again. */
    const forget = () => {
      this.ready = null;
      this.schemaData = null;
    };
    const sent = await this.sign(ready.signer, [instruction]).catch((e: unknown) => {
      forget();
      throw e;
    });
    onSigned({ signature: sent.signature, lastValidBlockHeight: sent.lastValidBlockHeight });
    if (!(await this.submit(sent.transaction))) {
      onSigned(null);
      forget();
      return 'failed';
    }
    return this.wait(sent.signature, sent.lastValidBlockHeight);
  }

  /** True when the account holds an attestation by XGlance's key, under its credential and schema, that never expires and
  carries exactly this nonce and these fields. It only reads: a missing schema or attestation, as after a devnet reset, is a mismatch. */
  async matches(address: string, nonce: Uint8Array, fields: AttestedFields): Promise<boolean> {
    const { signer, credential, schema } = await this.addresses();
    const schemaData = await this.readSchema(schema);
    if (!schemaData) return false;
    const account = await fetchMaybeAttestation(this.rpc, address as Address, { commitment: 'confirmed' });
    if (!account.exists || account.programAddress !== SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS) return false;
    const { data } = account;
    if (data.credential !== credential || data.schema !== schema || data.signer !== signer.address || data.expiry !== 0n) return false;
    if (data.nonce !== getAddressDecoder().decode(nonce)) return false;
    const onChain = deserializeAttestationData<AttestedFields>(schemaData, data.data);
    return SCHEMA_FIELDS.every((field) => onChain[field] === fields[field]);
  }

  /** The transaction that created the attestation at `address`: the oldest successful one that touched it. Throws when none is
  found, so a save is never confirmed without its transaction. */
  async creatingSignature(address: string): Promise<string> {
    const signatures = await this.rpc.getSignaturesForAddress(address as Address, { commitment: 'confirmed', limit: 1000 }).send();
    /** The RPC lists newest first, so the last successful entry is the oldest. */
    const created = signatures.findLast((entry) => entry.err === null);
    if (!created) throw new Error(`no transaction found for attestation ${address}`);
    return created.signature;
  }

  /** True when the account exists and belongs to the attestation program. */
  async exists(address: string): Promise<boolean> {
    const account = await fetchMaybeAttestation(this.rpc, address as Address, { commitment: 'confirmed' });
    return account.exists && account.programAddress === SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS;
  }
}
