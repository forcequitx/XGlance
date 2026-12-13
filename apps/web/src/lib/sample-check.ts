/** The figures of the real check of $TWO that the screenshots in `shots.ts` show, for the pictures of the extension drawn on the
page; each value is as the extension showed it. */
export const SAMPLE_CHECK = {
  symbol: 'TWO',
  name: 'TwoStrangers',
  atPostUsd: 0.000612,
  nowUsd: 0.00129,
  /** The move since the post as the extension showed it, from exact prices; the rounded prices above would give 111%. */
  changePct: 110,
  peakUsd: 0.00299,
  peakAfter: '9 hours after',
  /** 100% is measured against a balanced pool, half SOL or stablecoin: 2 × 133.3K ÷ 192.63K is over 100%, so the extension
  caps it (`realLiquidityPct` in apps/extension/src/lib/liquidity.ts). */
  realLiquidityShare: '100%',
  realLiquidityUsd: 133_300,
  claimedLiquidityUsd: 192_630,
  pools: [
    { pair: 'TWO / SOL', dex: 'PumpSwap', claimedUsd: 94_140, realUsd: 46_770 },
    { pair: 'TWO / SOL', dex: 'Meteora', claimedUsd: 86_170, realUsd: 77_720 },
    { pair: 'TWO / USDC', dex: 'Meteora DLMM Pro', claimedUsd: 12_320, realUsd: 8_810 },
  ],
  holders: 7_077,
  holdersDay: -29,
  holdersAllTime: 6_549,
  developerHolds: '0.04%',
  geckoTerminalScore: '82/100',
  sameTicker: 'At least 3 others',
  /** The price chart's shape, traced from the screenshot: each point is a share of the width and of the height. */
  chart: [
    [0, 0.05], [0.03, 0.04], [0.05, 0.12], [0.07, 0.16], [0.09, 0.33], [0.11, 0.25], [0.125, 0.55], [0.14, 1], [0.16, 0.88],
    [0.18, 0.92], [0.2, 0.72], [0.22, 0.66], [0.24, 0.78], [0.26, 0.62], [0.28, 0.66], [0.3, 0.7], [0.32, 0.58], [0.34, 0.68],
    [0.36, 0.82], [0.38, 0.84], [0.4, 0.78], [0.42, 0.74], [0.44, 0.6], [0.46, 0.42], [0.48, 0.3], [0.5, 0.18], [0.52, 0.12],
    [0.54, 0.3], [0.56, 0.2], [0.58, 0.36], [0.6, 0.44], [0.62, 0.5], [0.64, 0.38], [0.66, 0.46], [0.68, 0.56], [0.7, 0.46],
    [0.72, 0.58], [0.74, 0.52], [0.76, 0.6], [0.78, 0.5], [0.8, 0.56], [0.82, 0.48], [0.84, 0.58], [0.86, 0.66], [0.88, 0.7],
    [0.9, 0.62], [0.92, 0.6], [0.94, 0.66], [0.96, 0.58], [0.98, 0.62], [1, 0.64],
  ] as Array<[number, number]>,
  /** Where on the chart the peak is, as an index into `chart`. */
  chartPeak: 7,
} as const;
