/** Selectors for X's web DOM. X leaves data-testid off some surfaces, so posts, their text and quotes are also matched by
structure. */
export const ARTICLE = 'article[data-testid="tweet"], article:not([data-testid])';
export const POST_TEXT = '[data-testid="tweetText"], div.whitespace-pre-wrap[dir="auto"]';
export const QUOTED = 'div[role="link"][tabindex="0"], [data-slot="embedded-tweet-frame"]';
export const ACTION_BAR = '[role="group"]';
/** A link to X's search. A smart tag (a `$TICKER` link) and a price card under a post both link to a search whose query holds
`solana:<mint>`; the address is not in the post's text. */
export const SEARCH_LINK = 'a[href*="/search?"]';
/** A token's logo in a price card, served at `/finance/v1/crypto/solana/<mint>.png`. The card's chain badge uses the same path
with SOL's own address, which `isTokenMint` never takes for a token. */
export const TOKEN_LOGO = 'img[src*="/finance/v1/crypto/solana/"]';
export const STATUS_LINK = 'a[href*="/status/"]';
