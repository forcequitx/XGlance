/** Product name shown in the manifest, the popup, the welcome page, the cards on X and the website. */
export const BRAND = 'XGlance';
/** The headline on the popup, the welcome page and the website, in two parts: the second is drawn in the accent colour. */
export const HEADLINE = { lead: 'Check a token', accent: 'before you ape in.' } as const;
/** The product's website: the manifest's homepage, and the site the save button names. */
export const WEBSITE = 'https://xglance.xyz';

/** The XGlance mark in a 64 by 64 box: an open eyelid and its pupil in the main tone, three glance lines above in the second. */
export const MARK = {
  lid: 'M8 40c8-13 40-13 48 0',
  pupil: { cx: 32, cy: 45, r: 7 },
  rays: ['M32 10v9', 'M15 16l5 7', 'M49 16l-5 7'],
} as const;

/** The mascot that hides behind the "Someone calls a token on X?" pill, in a 30 by 30 box: three glance lines over a round head
with two eyes, and a hand at its lower left that holds the pill's end. */
export const MASCOT = {
  rays: 'M15 2.5v3.5M8.5 4.5l1.9 2.8M21.5 4.5l-1.9 2.8',
  head: { cx: 15, cy: 17.5, r: 11 },
  hand: { cx: 6.5, cy: 25, rx: 3.8, ry: 3.2 },
  eyes: [
    { cx: 13, cy: 16, rx: 3.2, ry: 3.6 },
    { cx: 20.5, cy: 16, rx: 3.2, ry: 3.6 },
  ],
  pupils: [
    { cx: 12.4, cy: 16.4, r: 1.7 },
    { cx: 19.9, cy: 16.4, r: 1.7 },
  ],
} as const;
