import type { IconName } from '@xglance/shared/icons';

/** A screenshot of the real extension, with its size in pixels so the page keeps its place while it loads. */
export interface Shot {
  src: string;
  width: number;
  height: number;
  alt: string;
}

/** One part of the extension, with its screenshot; `dark` is the same view in the dark theme, when it was taken in both. */
interface View {
  key: string;
  icon: IconName;
  title: string;
  text: string;
  shot: Shot;
  dark?: Shot;
}

/** Captured from the extension as published: on x.com, on @stitchdegen's post about $TWO, and its toolbar dashboard. */
export const VIEWS: View[] = [
  {
    key: 'overview',
    icon: 'trendUp',
    title: 'Overview',
    text: 'The change since the post over its price chart, the price at the post and now, the peak, real liquidity, and whether this is the token CoinGecko lists.',
    shot: { src: '/shots/x-check-overview.png', width: 565, height: 530, alt: 'Overview of $TWO: up 110% since the post, its price chart, at post $0.000612, now $0.00129, real liquidity 100%.' },
  },
  {
    key: 'safety',
    icon: 'shield',
    title: 'Safety',
    text: 'Whether anyone can still mint or freeze the token, the main pool’s liquidity lock, the developer’s holdings and GeckoTerminal’s score.',
    shot: { src: '/shots/x-check-safety.png', width: 565, height: 513, alt: 'Safety of $TWO: mint and freeze authority renounced, developer holds 0.04%, GeckoTerminal score 82 of 100.' },
  },
  {
    key: 'holders',
    icon: 'users',
    title: 'Holders',
    text: 'How many wallets hold the token and how that moved over a day, a week, a month and all time, with the share the largest wallets hold.',
    shot: { src: '/shots/x-check-holders.png', width: 565, height: 550, alt: 'Holders of $TWO: 7,077 now, down 29 in 24 hours, up 6,549 all time.' },
  },
  {
    key: 'traders',
    icon: 'trophy',
    title: 'Traders',
    text: 'The ten most profitable traders of the token, with their buys and sells and what they made, realised and not yet.',
    shot: { src: '/shots/x-check-traders.png', width: 565, height: 626, alt: 'Top 10 traders of $TWO: 2 of 10 never bought here, +$461.02K realised in all, each with buys, sells, realised and unrealised profit.' },
  },
  {
    key: 'pools',
    icon: 'swap',
    title: 'Pools',
    text: 'Each top pool with the SOL, USDC or USDT really in it, how much of it is locked, and when it opened.',
    shot: { src: '/shots/x-check-pools.png', width: 565, height: 544, alt: 'Pools of $TWO: claimed $192.63K, real $133.3K, a PumpSwap pool 100% locked and two Meteora pools.' },
  },
  {
    key: 'dashboard',
    icon: 'house',
    title: 'Dashboard',
    text: 'The toolbar button opens your checks: how many today, the copies caught, the fake or empty pools, and the latest call.',
    shot: {
      src: '/shots/popup-today-light.png',
      width: 800,
      height: 1082,
      alt: 'The XGlance dashboard: checks today, copies caught, fake or empty liquidity, and the latest check, $TWO up 113% since the post.',
    },
    /** Captured a few minutes apart from the check on x.com, so $TWO reads +113% here and +110% there. The dark shot's alt is
    empty because the page always uses the light shot's. */
    dark: { src: '/shots/popup-today-dark.png', width: 800, height: 1082, alt: '' },
  },
];
