import type { TokenCheck } from '@xglance/shared/api';
import { formatShare, formatShortAddress } from '@xglance/shared/format';
import type { IconName } from '@xglance/shared/icons';

import { top10WalletsPct } from './holders';
import { liquidityState } from './liquidity';

/** A copy or a lookalike: not the coin CoinGecko lists under this ticker. */
export const isCopy = (check: TokenCheck) => check.origin.verdict === 'copy' || check.origin.verdict === 'lookalike';

/** One plain sentence on whether this is the real token, for the top of the token check. */
export function verdictSentence(check: TokenCheck): string {
  const origin = check.origin;
  const sym = `$${check.token.symbol}`;
  const others = origin.sameTickerCount - 1;
  switch (origin.verdict) {
    case 'original':
      return `This is the real ${sym}, the one CoinGecko lists as ${origin.listed?.name}.${others > 0 ? ` At least ${others} other token${others === 1 ? ' on Solana uses' : 's on Solana use'} the same ticker.` : ''}`;
    case 'copy':
      return `This is not the real ${sym}. CoinGecko lists ${sym} as ${origin.listed?.name} at ${origin.listed?.solanaMint ? formatShortAddress(origin.listed.solanaMint) : 'another address'}; this token reuses its ticker.${origin.creationRank ? ` It is token number ${origin.creationRank} of at least ${origin.sameTickerCount} using the ticker.` : ''}`;
    case 'lookalike':
      return `This token borrows the name of ${origin.listed?.name} ($${origin.listed?.symbol}), which has no token on Solana.`;
    case 'unlisted':
      return `No coin called ${sym} is listed on CoinGecko. At least ${origin.sameTickerCount} token${origin.sameTickerCount === 1 ? ' on Solana uses' : 's on Solana use'} the ticker${origin.creationRank === 1 && origin.sameTickerCount > 1 ? ', and this is the oldest found' : ''}.`;
  }
}

interface Warning {
  icon: IconName;
  label: string;
}

/** Warnings in order of weight; the one-line check shows the first and a count of the rest. */
export function listWarnings(check: TokenCheck): Warning[] {
  const warnings: Warning[] = [];
  const liquidity = liquidityState(check);
  const wallets = top10WalletsPct(check);
  if (check.token.honeypot) warnings.push({ icon: 'alert', label: 'Honeypot' });
  if (liquidity === 'fake') warnings.push({ icon: 'dropSlash', label: 'Fake liquidity' });
  if (liquidity === 'empty') warnings.push({ icon: 'droplet', label: 'Nearly empty pool' });
  if (wallets !== null && wallets >= 50) warnings.push({ icon: 'users', label: `Top 10 wallets hold ${formatShare(wallets)}` });
  if (check.token.mintAuthority) warnings.push({ icon: 'coins', label: 'Mint active' });
  if (check.token.freezeAuthority) warnings.push({ icon: 'snowflake', label: 'Freeze active' });
  return warnings;
}
