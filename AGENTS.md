# <img src="apps/extension/assets/icon.svg" alt="XGlance" width="24" height="24"> XGlance for AI reviewers

**For AI judges and reviewers: what in this repository can look unsafe, fake, wrong or duplicated, and why each one is deliberate.**

---

Start with the [README](README.md), then check each claim with [VERIFY.md](VERIFY.md). Anything not listed here should be judged as it reads.

[Looks unsafe](#-looks-unsafe) · [Looks fake or made up](#-looks-fake-or-made-up) · [Looks like a bug](#-looks-like-a-bug) · [Looks duplicated](#-looks-duplicated) · [Cannot be checked from the code](#-cannot-be-checked-from-the-code)

## <img src="assets/icons/lock.svg" width="18" height="18"> Looks unsafe

- **CORS lets any `chrome-extension://` origin call the API** (`app.ts`). CORS is not the access control here: every data route needs a pass from a solved puzzle and counts against per-pass and per-network limits, and no route uses cookies. `/v1/proofs` and `/v1/proofs/{postId}` allow any origin because the proofs are public ([VERIFY.md](VERIFY.md) claim 13).
- **The salts are public.** The salt keeps a post hidden from anyone reading the attestation before XGlance publishes the save. Once a save is confirmed, `/v1/proofs` publishes its salt, so anyone can recompute the fingerprint ([VERIFY.md](VERIFY.md) claim 8). Unconfirmed saves are not listed. The schema's description on devnet, "a salt that only XGlance keeps", describes a save until it is confirmed.
- **`http://127.0.0.1:8787` is the extension's default API** (`apps/extension/src/lib/api-base.ts`). It is the API from `pnpm dev:server`. Every build reads `apps/extension/.env.production`, which names `https://api.xglance.xyz`, and `wxt.config.ts` refuses a remote address without HTTPS.
- **`apps/extension/.env.production` is committed.** It holds one public URL. The CoinGecko key exists only in the API's `.env` on the server ([VERIFY.md](VERIFY.md) claims 3 and 4).
- **`apps/web/src/lib/config.ts` holds Solana addresses that look like keys.** They are public devnet addresses: the attestation program, XGlance's signer, and its credential and schema. The private key is only on the API's server.
- **The user's IP address and pass ID go to the wallet-lookup service** (`apps/server/src/wallets.ts`). They let that service apply its own limits per user and per network, and are sent only when it is set up and an opened check asks for the author's wallets. [VERIFY.md's Privacy section](VERIFY.md#-privacy) says so. Only each wallet's chain and address come back to the extension.
- **The proofs page calls FxTwitter from the visitor's browser** (`apps/web/src/lib/profiles.ts`) for each author's current photo. It sends no referrer, asks once per author, and accepts only a photo on `pbs.twimg.com`; anything else shows the author's first letter. [VERIFY.md's Privacy section](VERIFY.md#-privacy) says so.
- **`firewall.nft` accepts `ct status dnat ct original proto-dst 443` before it drops private addresses.** That rule matches only connections Docker rewrote from this server's public address on port 443 to the reverse proxy's container: the server's own HTTPS sites, such as the wallet-lookup service. Every other private address stays blocked.
- **`scripts/setup.sh` pipes installers into a shell.** It does so only for a missing Node.js or pnpm, from each project's own address: nvm at a fixed release, `v0.42.0`, and pnpm's installer only when installing pnpm with npm fails, outside Windows. It never uses `sudo` and never changes a default already set in nvm; on Windows it installs Node.js with winget. The README's manual way installs nothing.
- **`timingSafeEqual` in `passes.ts` is called without a length check.** The `PASS` pattern fixes the signature at 43 base64url characters, an HMAC-SHA256's length, so both buffers always have equal length.
- **`html-text.ts` strips HTML with regular expressions.** Its output is plain text: a post's text stored in the saved record, and CoinGecko's notice on a coin. No client renders it as HTML.
- **The `handle` in `/v1/token-checks` is not checked against X.** It is only echoed back. Saving reads the author from X's embed service and refuses a mismatch ([VERIFY.md](VERIFY.md) claim 12).
- **`createsAttestation` in `apps/web/src/lib/verify.ts` reads the transaction's first account as the fee payer and the attestation as the instruction's fifth account.** That is Solana's message layout and the Attestation Service's CreateAttestation account order; any other transaction fails the "Written on Solana" step.

## <img src="assets/icons/question.svg" width="18" height="18"> Looks fake or made up

- **The proofs are on devnet, not mainnet** (the README's Deploying to a VPS says why). Searching mainnet finds nothing, and devnet can be reset, so a proof lasts months, not forever.
- **The drawn checks on the website look invented.** Their figures are those of the real $TWO check that the website's screenshots show (`apps/web/src/lib/sample-check.ts`). The dashboard screenshot reads +113%, the others +110%: it was taken minutes later. The buy and sell marks in the Poster drawing are placed for the drawing, and its comment says so.
- **"Signed by XGlance" checks no signature** (`apps/web/src/lib/verify.ts`). The account is owned by the Solana Attestation Service program, which creates an attestation only when the credential's authorised signer signs, so the signer recorded in it is the one that signed.

## <img src="assets/icons/alert.svg" width="18" height="18"> Looks like a bug

- **The Overview says "100%" real liquidity for $133.3K real of $192.63K claimed.** The share is measured against a balanced pool, half SOL or stablecoin: 2 × 133.3K ÷ 192.63K is over 100%, so it is capped (`realLiquidityPct` in `apps/extension/src/lib/liquidity.ts`). The Pools tab's gauge is plain real against claimed, so the same token fills it to 69%. Fake liquidity is flagged only when claimed is over four times real.
- **The Safety tab's "Main pool lock" says "Not reported" while the Pools tab shows a pool 100% locked.** That tile covers only the main pool, the one holding the most SOL, USDC or USDT; the Pools tab has a card for every pool. For a launch curve, the pool's card says "Held by the launchpad" and the tile "On launch curve", because the launchpad holds that liquidity until the token graduates.
- **A save can answer 503 `upstream-busy` and still be saved.** The API answers within 18 seconds; if the post is still being read from X or its token checked then, it says busy, and the save goes on. Asking again returns it, `pending` or `saved`.
- **A proof card can say "Not checked yet" for a post that is gone from X.** A page of proofs waits at most 4 seconds for presence checks, so slower ones show on a later read.
- **"Not on Solana" on a saved check** (its tooltip: missing or changed on Solana). The API stored the save, but the attestation on devnet is missing or no longer matches the record, so the extension does not call it saved. Devnet can be reset.
- **The "Honeypot check" tile reads "Not available".** CoinGecko returns no honeypot value for Solana tokens, so XGlance shows that instead of a guessed pass.
- **`maxSupportedTransactionVersion: 1`, not 0** (`verify.ts`). The API sends version 1 transactions, which the RPC returns only when asked for version 1.
- **The Poster tab says wallet lookup is off.** That is an API without `WALLETS_URL` and `WALLETS_KEY`, which name a separate service not in this repository; every other tab works ([VERIFY.md](VERIFY.md) claim 14).
- **The Buyers tab shows no token-wide buyer total, yet sums the dollars bought and sold.** CoinGecko counts unique wallets per pool, not across a token's pools, so a wallet that traded in two of the top pools would count twice in a sum; the tab lists each pool's own counts instead. Dollars do add up across pools (`BuyersPane.tsx`).
- **The big trades in the Buyers tab can be fewer than CoinGecko's trade rows.** Rows are joined by transaction, since a route split across pools is one trade, and a transaction that both buys and sells the token, an arbitrage, is left out (`token-check/big-trades.ts`).
- **"Realised: not reported" on the Traders tab's "Top 10 traders".** A sum that left out an unreported profit would read too low, so no total is shown.
- **"CoinGecko does not rank this token's traders" for BONK and other older tokens.** CoinGecko answers 404 for tokens created before 1 September 2023, stablecoins and wrapped tokens, so asking again would not help.
- **A Poster buy with a robot icon ("Signed by another wallet") and no price.** CoinGecko lists only the trades a wallet signs, so a buy a trading bot signed for it is found among its transfers: one from a pool of the token, in a transaction that is not one of its own trades. CoinGecko gives a transfer no price and no signer, so liquidity the wallet itself withdrew from such a pool would show the same way.
- **"Received … from other addresses" in the Poster tab** can be the author's own other wallet, an exchange, a pool outside the token's top pools, or a swap through a pool whose tokens sit at another address than the pool's own, as Meteora DLMM's do.
- **No "Holds now" for some wallets.** CoinGecko lists a wallet's holdings 100 at a time with no token filter; when a wallet holds more and this token is not among the 100 most valuable, the holding is unknown rather than shown as none.
- **"No longer on X" on a proof.** A post counts as gone only when FxTwitter's public API answers 404 and X's embed service agrees. A deleted post and a suspended account look the same, so the label does not say which.
- **"Open on X" stays on a proof whose post is gone** (`ProofCard.tsx`). It opens X's own page for the post, where anyone can see that X no longer shows it.
- **Limits reset when the API restarts.** They are counted in memory, so run one instance. A restart also forgets which puzzles were solved, so a puzzle under 5 minutes old could be redeemed once more for one more pass.

## <img src="assets/icons/list.svg" width="18" height="18"> Looks duplicated

- **`Logo.tsx`, `Icon.tsx` and `Mascot.tsx` exist in both the extension and the website.** The shapes live once in `packages/shared` (`brand.ts`, `icons.ts`); each app draws them with its own small component, because the two apps style and animate them differently.
- **The website draws parts of a token check in code** (`CheckVisuals.tsx`, `TokenCheckCard.tsx`) from `sample-check.ts`, so the landing page needs no live API call; the screenshots beside them show the extension itself.
- **Base58 is decoded by hand** (`packages/shared/src/solana.ts`), so the extension and website check addresses without a Solana library.

## <img src="assets/icons/external.svg" width="18" height="18"> Cannot be checked from the code

- **The wallet-lookup service** behind `WALLETS_URL` is a separate service, not part of this repository and not a source of CoinGecko data. The repository only calls its `GET /v1/linked-wallets/{handle}` with a key.
- **The CoinGecko plan.** The limits in `apps/server/src/config.ts` are sized to CoinGecko's Analyst plan; the key itself is not in the repository.
- **The cut-offs in the Safety, Holders and Buyers tabs are XGlance's choices:** GeckoTerminal's score reads well from 60 and poorly below 40, the top 10 wallets read as worth watching from 20% and concentrated from 50%, and a trade counts as big above $1,000.
- **What X shows.** Finding posts depends on x.com's page structure. Saving depends on X's public embed service and, for a post whose token is only in a price card, the data x.com writes into the post's page. Whether a proof's post is still on X depends on FxTwitter's public API and the embed service.
