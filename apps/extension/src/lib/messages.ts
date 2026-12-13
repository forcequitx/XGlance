import { defineExtensionMessaging } from '@webext-core/messaging';
import type { LinkedWallets, PostTrades, SavedPost, TokenActivity, TokenCheckRequestItem, TokenCheckResult } from '@xglance/shared/api';

import type { SaveFailure } from './saves';

/** Calls from the content script and popup to the background, which alone talks to the XGlance API. */
interface ProtocolMap {
  tokenChecks(items: TokenCheckRequestItem[]): TokenCheckResult[];
  tokenActivity(mint: string): TokenActivity | null;
  linkedWallets(handle: string): LinkedWallets | null;
  postTrades(item: TokenCheckRequestItem): PostTrades | null;
  savedPost(item: TokenCheckRequestItem): SavedPost | null;
  savePost(item: TokenCheckRequestItem): SavedPost | SaveFailure;
  exchangeRates(): Record<string, number> | null;
  inlineLogo(url: string): string | null;
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();
