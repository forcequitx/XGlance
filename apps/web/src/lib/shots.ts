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

/** The token check of @stitchdegen's post about $TWO, drawn by the extension's own card with the figures that check showed on x.com,
and the toolbar dashboard captured from the extension. */
export const VIEWS: View[] = [
  {
    key: 'overview',
    icon: 'trendUp',
    title: 'Overview',
    text: 'The change since the post over its price chart, the price at the post and now, the peak, real liquidity, and whether this is the token CoinGecko lists.',
    shot: { src: '/shots/x-check-overview.png', width: 565, height: 615, alt: 'Overview of $TWO: up 110% since the post, its price chart, at post $0.000612, now $0.00129, peak $0.00299, real liquidity 100%.' },
  },
  {
    key: 'safety',
    icon: 'shield',
    title: 'Safety',
    text: 'Whether anyone can still mint or freeze the token, the main pool’s liquidity lock, the developer’s holdings and GeckoTerminal’s score.',
    shot: { src: '/shots/x-check-safety.png', width: 565, height: 714, alt: 'Safety of $TWO: GeckoTerminal score 82 of 100, mint and freeze authority renounced, developer holds 0.04%.' },
  },
  {
    key: 'holders',
    icon: 'users',
    title: 'Holders',
    text: 'How many wallets hold the token and how that moved over a day, a week, a month and all time, with the share the largest wallets hold.',
    shot: { src: '/shots/x-check-holders.png', width: 565, height: 596, alt: 'Holders of $TWO: 7,077 now, down 29 in 24 hours, up 6,549 all time.' },
  },
  {
    key: 'traders',
    icon: 'trophy',
    title: 'Traders',
    text: 'The ten most profitable traders of the token, with their buys and sells and what they made, realised and not yet.',
    shot: { src: '/shots/x-check-traders.png', width: 565, height: 770, alt: 'Top 10 traders of $TWO: +$461.02K realised in all, 2 of 10 never bought here, each with buys, sells, realised and unrealised profit.' },
  },
  {
    key: 'pools',
    icon: 'swap',
    title: 'Pools',
    text: 'Each top pool with the SOL, USDC or USDT really in it, how much of it is locked, and when it opened.',
    shot: { src: '/shots/x-check-pools.png', width: 565, height: 770, alt: 'Pools of $TWO: a gauge of $133.3K real of $192.63K claimed, then a card per pool, the PumpSwap pool 100% locked.' },
  },
  {
    key: 'dashboard',
    icon: 'house',
    title: 'Dashboard',
    text: 'The toolbar button opens your checks: how many today, the copies caught, the fake or empty pools, and the latest call.',
    /** Captured a few minutes after the check on x.com, so $TWO reads +113% here and +110% there. */
    shot: {
      src: '/shots/popup-today-light.png',
      width: 800,
      height: 1082,
      alt: 'The XGlance dashboard: checks today, copies caught, fake or empty liquidity, and the latest check, $TWO up 113% since the post.',
    },
    /** Empty alt: the page always uses the light shot's. */
    dark: { src: '/shots/popup-today-dark.png', width: 800, height: 1082, alt: '' },
  },
];
