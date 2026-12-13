/** Selectors for X's web DOM. X leaves data-testid off some surfaces, so posts, their text and quotes are also matched by
structure. */
export const ARTICLE = 'article[data-testid="tweet"], article:not([data-testid])';
export const POST_TEXT = '[data-testid="tweetText"], div.whitespace-pre-wrap[dir="auto"]';
export const QUOTED = 'div[role="link"][tabindex="0"], [data-slot="embedded-tweet-frame"]';
export const ACTION_BAR = '[role="group"]';
/** X's smart tag: it shows `solana:<mint>` in a post as a `$TICKER` link whose search query keeps the address. */
export const SMART_TAG_LINK = 'a[href*="src=smarttag_click"]';
export const STATUS_LINK = 'a[href*="/status/"]';
