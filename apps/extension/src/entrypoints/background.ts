import type { TokenCheckRequestItem } from '@xglance/shared/api';
import { isTokenMint } from '@xglance/shared/solana';
import { isPostId, isXHandle } from '@xglance/shared/x-post';

import { getExchangeRates, getTokenActivity, getTokenChecks } from '@/lib/api';
import { ITEMS_PER_MESSAGE } from '@/lib/config';
import { getInlineLogo } from '@/lib/inline-logo';
import { onMessage } from '@/lib/messages';
import { getSavedPost, savePost } from '@/lib/saves';
import { UNUSED_KEYS } from '@/lib/storage';
import { getLinkedWallets, getPostTrades } from '@/lib/wallets';

const isText = (value: unknown): value is string => typeof value === 'string';
/** Messages are checked before use, as Chrome advises: the content script runs inside x.com, so its messages are not trusted. */
const isCheckItem = (item: TokenCheckRequestItem) => isText(item?.postId) && isText(item.handle) && isText(item.mint) && isPostId(item.postId) && isXHandle(item.handle) && isTokenMint(item.mint);

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'update') void storage.removeItems([...UNUSED_KEYS]);
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
  });
  onMessage('tokenChecks', ({ data }) => (Array.isArray(data) ? getTokenChecks(data.slice(0, ITEMS_PER_MESSAGE).filter(isCheckItem)) : []));
  onMessage('tokenActivity', ({ data }) => (isText(data) && isTokenMint(data) ? getTokenActivity(data) : null));
  /** getLinkedWallets checks the handle's form and getInlineLogo the logo's host, so these two only need a string here. */
  onMessage('linkedWallets', ({ data }) => (isText(data) ? getLinkedWallets(data) : null));
  onMessage('postTrades', ({ data }) => (isCheckItem(data) ? getPostTrades({ postId: data.postId, handle: data.handle, mint: data.mint }) : null));
  onMessage('savedPost', ({ data }) => (isCheckItem(data) ? getSavedPost({ postId: data.postId, handle: data.handle, mint: data.mint }) : null));
  onMessage('savePost', ({ data }) => (isCheckItem(data) ? savePost({ postId: data.postId, handle: data.handle, mint: data.mint }) : 'failed'));
  onMessage('exchangeRates', () => getExchangeRates());
  onMessage('inlineLogo', ({ data }) => (isText(data) ? getInlineLogo(data) : null));
});
