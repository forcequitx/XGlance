import type { Verdict } from './api';
import type { IconName } from './icons';

/** How a verdict is shown: `label` fits a chip; `title` is the full verdict; `tone` is up for the real token, warn for a copy or
a lookalike, flat when CoinGecko lists no such coin. */
export const VERDICT: Record<Verdict, { label: string; title: string; icon: IconName; tone: 'up' | 'warn' | 'flat' }> = {
  original: { label: 'Verified', title: 'Verified original', icon: 'seal', tone: 'up' },
  copy: { label: 'Copy', title: 'Copy', icon: 'alert', tone: 'warn' },
  lookalike: { label: 'Lookalike', title: 'Lookalike', icon: 'alertCircle', tone: 'warn' },
  unlisted: { label: 'Not listed', title: 'Not listed on CoinGecko', icon: 'question', tone: 'flat' },
};
