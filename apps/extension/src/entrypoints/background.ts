import type { TokenCheckRequestItem } from '@xglance/shared/api';
import { isTokenMint } from '@xglance/shared/solana';
import { isPostId, isXHandle } from '@xglance/shared/x-post';

import { getBigTrades, getExchangeRates, getTokenActivity, getTokenChecks } from '@/lib/api';
import { ITEMS_PER_MESSAGE } from '@/lib/config';
import { getInlineLogo } from '@/lib/inline-logo';
import { onMessage } from '@/lib/messages';
import { getSavedPost, savePost } from '@/lib/saves';
import { getLinkedWallets, getPostTrades } from '@/lib/wallets';

const isText = (value: unknown): value is string => typeof value === 'string';
/** Messages are checked before use, as Chrome advises: the content script runs inside x.com, so its messages are not trusted. */
function isCheckItem(value: unknown): value is TokenCheckRequestItem {
  const item = value as Partial<Record<keyof TokenCheckRequestItem, unknown>> | null;
  return isText(item?.postId) && isText(item.handle) && isText(item.mint) && isPostId(item.postId) && isXHandle(item.handle) && isTokenMint(item.mint);
}
/** The checked fields alone, so nothing else a message carries reaches the API. */
const onlyItem = ({ postId, handle, mint }: TokenCheckRequestItem): TokenCheckRequestItem => ({ postId, handle, mint });

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
  });
  onMessage('tokenChecks', ({ data }) => (Array.isArray(data) ? getTokenChecks(data.slice(0, ITEMS_PER_MESSAGE).filter(isCheckItem).map(onlyItem)) : []));
  onMessage('tokenActivity', ({ data }) => (isText(data) && isTokenMint(data) ? getTokenActivity(data) : null));
  onMessage('refreshTokenActivity', ({ data }) => (isText(data) && isTokenMint(data) ? getTokenActivity(data, true) : null));
  /** getLinkedWallets checks the handle's form, so a string is enough here. */
  onMessage('linkedWallets', ({ data }) => (isText(data) ? getLinkedWallets(data) : null));
  onMessage('postTrades', ({ data }) => (isCheckItem(data) ? getPostTrades(onlyItem(data)) : null));
  onMessage('refreshPostTrades', ({ data }) => (isCheckItem(data) ? getPostTrades(onlyItem(data), true) : null));
  onMessage('bigTrades', ({ data }) => (isCheckItem(data) ? getBigTrades(onlyItem(data)) : null));
  onMessage('savedPost', ({ data }) => (isCheckItem(data) ? getSavedPost(onlyItem(data)) : null));
  onMessage('savePost', ({ data }) => (isCheckItem(data) ? savePost(onlyItem(data)) : 'failed'));
  onMessage('exchangeRates', () => getExchangeRates());
  /** getInlineLogo checks the logo's host, so a string is enough here. */
  onMessage('inlineLogo', ({ data }) => (isText(data) ? getInlineLogo(data) : null));
});
