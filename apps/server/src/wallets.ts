import type { LinkedWallet, LinkedWallets } from '@xglance/shared/api';
import { isSolanaAddress } from '@xglance/shared/solana';

import type { Config } from './config.ts';

/** A lookup of a handle nobody has asked about can be slow, so this is longer than the API's other upstream timeouts. */
const TIMEOUT_MS = 20_000;

/** Why a wallet lookup failed: the wallet-lookup API refused this caller, or it could not give a usable answer. */
export class WalletLookupError extends Error {
  readonly code: 'rate-limited' | 'upstream-unavailable';
  readonly retryAfter: number | undefined;

  constructor(status: number, retryAfter?: number) {
    super(status ? `wallet-lookup API answered ${status}` : 'wallet-lookup API sent an answer of the wrong shape');
    this.code = status === 429 ? 'rate-limited' : 'upstream-unavailable';
    this.retryAfter = retryAfter;
  }
}

/** Linked wallets passed on for one account; an answer with more is refused. */
const MAX_LINKED_WALLETS = 20;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

const isLinkedWallet = (w: unknown): w is LinkedWallet => {
  const { chain, address } = (w ?? {}) as Partial<LinkedWallet>;
  return typeof address === 'string' && ((chain === 'solana' && isSolanaAddress(address)) || (chain === 'evm' && EVM_ADDRESS.test(address)));
};

/** The wallets an X account's owner linked themselves, from the external wallet-lookup API at `{WALLETS_URL origin}/v1/linked-wallets/`:
one GET with its key, sent only when it is set up and an opened check asks. The pass ID and caller's address let it limit per user
and per network. An answer of any other shape is refused, so it never reaches the extension. */
export async function lookupLinkedWallets(source: NonNullable<Config['wallets']>, handle: string, passId: string, clientIp: string): Promise<LinkedWallets> {
  /** A redirect is refused, not followed, so the key and the caller's details never go to another address. */
  const res = await fetch(`${source.url}/v1/linked-wallets/${encodeURIComponent(handle)}`, {
    headers: { authorization: `Bearer ${source.key}`, 'x-install-id': passId, 'x-forwarded-for': clientIp },
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    /** An unread body would hold its pooled connection until garbage collection. */
    await res.body?.cancel();
    const retryAfter = Number(res.headers.get('retry-after'));
    throw new WalletLookupError(res.status, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined);
  }
  const { wallets, complete } = (await res.json()) as Partial<LinkedWallets>;
  if (!Array.isArray(wallets) || wallets.length > MAX_LINKED_WALLETS || !wallets.every(isLinkedWallet) || typeof complete !== 'boolean') throw new WalletLookupError(0);
  /** Only the chain and address are passed on; any other field the wallet-lookup API sends stays on the server. */
  return { wallets: wallets.map(({ chain, address }) => ({ chain, address })), complete };
}
