# <img src="apps/extension/assets/icon.svg" alt="XGlance" width="24" height="24"> Verify XGlance

**For every judge, human or AI: the README's main claims, where each one's proof is in the code, what to look for there, and, where one exists, a command or click that checks it.**

---

Start with the [README](README.md). AI reviewers should also read [AGENTS.md](AGENTS.md), which lists what looks fake, unsafe or wrong but is deliberate.

[Before you start](#-before-you-start) · [Verify each claim](#-verify-each-claim) · [The XGlance API](#-the-xglance-api) · [CoinGecko API](#-how-the-coingecko-api-is-used) · [Solana](#-how-solana-is-used) · [Code map](#-where-to-find-each-feature) · [Privacy](#-privacy) · [Glossary](#-glossary)

## <img src="assets/icons/down.svg" width="18" height="18"> Before you start

- **Reading only:** every claim can be checked by reading the files named under it.
- **Running the checks:** you need Node.js 24 and pnpm 10. Run `bash scripts/setup.sh` once at the repository root, which installs them when they are missing and then the packages (open a new terminal afterwards when it says so), or `pnpm install` when you already have them; each command below then runs from there, in Bash, with no keys except claim 14's. The live API is `https://api.xglance.xyz`.

## <img src="assets/icons/seal.svg" width="18" height="18"> Verify each claim

**1. It works end to end, and a judge can build it from a fresh clone with no keys**

> **Code:** the `judge` script in [`package.json`](package.json); [`apps/extension/.env.production`](apps/extension/.env.production)<br>
> **Look for:** `pnpm judge` runs `pnpm build:web`, which builds the extension, packs it as the website's download and builds the website, then serves the website. Builds read `.env.production`, which names the live API, so no key is needed.<br>
> **Check:** the API answers `{"ok":true}`; the built extension has host permissions only for the live API and CoinGecko's two logo hosts; the site answers at `http://localhost:4173`. The last command keeps serving until Ctrl+C.

```bash
curl https://api.xglance.xyz/health
pnpm build:web
node -p "require('./apps/extension/.output/chrome-mv3/manifest.json').host_permissions"
pnpm judge
```

**2. All token data comes from 16 CoinGecko endpoints**

> **Code:** [`onchain.ts`](apps/server/src/coingecko/onchain.ts), [`coins.ts`](apps/server/src/coingecko/coins.ts), [`exchange-rates.ts`](apps/server/src/coingecko/exchange-rates.ts)<br>
> **Look for:** each `cg.get<` call: 13 on-chain endpoints, `/search` and `/coins/{id}`, and `/exchange_rates`, as listed under [How the CoinGecko API is used](#-how-the-coingecko-api-is-used).<br>
> **Check:** the command prints 16 lines. `trades/range` is called on two of them, and one line, with `${kind}`, serves both `wallets/{wallet}/trades` and `wallets/{wallet}/transfers`.

```bash
grep -n "cg.get<" apps/server/src/coingecko/*.ts
```

**3. The CoinGecko key never leaves the server**

> **Code:** [`client.ts`](apps/server/src/coingecko/client.ts), the only file that sends it<br>
> **Look for:** the key goes only into a request header to CoinGecko, with `redirect: 'manual'`, so it never follows a redirect to another host, and it is never logged.<br>
> **Check:** neither the extension's nor the website's code names the key, and the built extension holds no CoinGecko address or key header.

```bash
grep -rn "COINGECKO_API_KEY\|coinGeckoKey" apps/extension/src apps/web/src
grep -rlE "pro-api.coingecko.com|x-cg-pro-api-key" apps/extension/.output/chrome-mv3
```

Both print nothing.

**4. No real key is committed**

> **Code:** [`apps/server/.env.example`](apps/server/.env.example)<br>
> **Look for:** every secret setting is empty. `.env` files are git-ignored. Three env files are committed: the two `.env.example` files, whose secret settings are empty, and `apps/extension/.env.production`, which holds only the live API's address.<br>
> **Check:** the first command lists the three files; the second prints each secret setting with nothing after its `=`; the third prints nothing.

```bash
git ls-files "*.env*"
git grep -nE "^(COINGECKO_API_KEY|PASS_SECRET|WALLETS_KEY|SOLANA_DEVNET_KEYPAIR)=" -- "*.env*"
git ls-files "*.env"
```

**5. Real or copy follows CoinGecko's listing**

> **Code:** [`origin.ts`](apps/server/src/token-check/origin.ts), [`coins.ts`](apps/server/src/coingecko/coins.ts)<br>
> **Look for:** `tokenOrigin` answers `original` when CoinGecko links the token to a listed coin, or when the token's address is the Solana address of a coin CoinGecko lists under its ticker or name; `copy` when such a coin is on Solana at another address; `lookalike` or `unlisted` otherwise.<br>
> **Check:** open the check under [Ansem's post](https://x.com/blknoiz06/status/2120833445408510011); its Overview names the listed coin.

**6. Real liquidity counts only SOL, USDC and USDT, and fake liquidity is flagged above four times that**

> **Code:** [`apps/server/src/token-check/liquidity.ts`](apps/server/src/token-check/liquidity.ts), [`apps/extension/src/lib/liquidity.ts`](apps/extension/src/lib/liquidity.ts)<br>
> **Look for:** on the server, `referenceSide` takes only a pool's SOL, USDC or USDT side and `liquidityFacts` sums those as `referenceUsd`; in the extension, `FAKE_LIQUIDITY_RATIO` is 4 and `isFakeLiquidity` compares claimed with four times `referenceUsd`.<br>
> **Check:** the Pools tab shows a "Real of claimed" gauge beside "Claimed", and "Real" on each pool's card.

**7. Every check credits CoinGecko**

> **Code:** [`TokenCheckFull.tsx`](apps/extension/src/components/token-check/TokenCheckFull.tsx), [`TokenCheckLine.tsx`](apps/extension/src/components/token-check/TokenCheckLine.tsx), [`TodayTab.tsx`](apps/extension/src/components/popup/TodayTab.tsx), [`Footer.tsx`](apps/web/src/components/Footer.tsx)<br>
> **Look for:** "Data provided by" and CoinGecko's logo, linked to coingecko.com, at the foot of every opened check and under the newest check in the toolbar dashboard; "Source: CoinGecko" on the line under each post; "Data powered by CoinGecko" in the website's footer on both pages.<br>
> **Check:** open any check, look at the line under a post, open the toolbar dashboard, or scroll to the foot of [xglance.xyz](https://xglance.xyz).

**8. Every saved call is public, and anyone can match it to its attestation on Solana**

> **Code:** `proofs` in [`saves.ts`](apps/server/src/saves/saves.ts), `fingerprint` in [`record.ts`](apps/server/src/saves/record.ts)<br>
> **Look for:** `/v1/proofs` returns each confirmed save's record, salt, attestation address and transaction. The fingerprint, SHA-256 of salt and record, is the attestation's nonce.<br>
> **Check:** the script recomputes the fingerprint of the newest proof and reads the nonce from devnet. It prints `match: true`. Bytes 1 to 32 of an attestation account are its nonce; byte 0 is the account type.

```bash
node --input-type=module -e "
import { createHash } from 'node:crypto';
import { encodeBase58 } from './packages/shared/src/solana.ts';
const { proofs: [p] } = await (await fetch('https://api.xglance.xyz/v1/proofs')).json();
const nonce = encodeBase58(createHash('sha256').update(Buffer.from(p.salt, 'base64')).update(Buffer.from(p.record, 'base64')).digest());
const rpc = { jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [p.address, { encoding: 'base64' }] };
const { result } = await (await fetch('https://api.devnet.solana.com', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(rpc) })).json();
const onChain = encodeBase58(Buffer.from(result.value.data[0], 'base64').subarray(1, 33));
console.log({ address: p.address, nonce, onChain, match: nonce === onChain });
"
```

**9. Each proof is a Solana Attestation Service attestation signed by XGlance**

> **Code:** [`attestation.ts`](apps/server/src/saves/attestation.ts)<br>
> **Look for:** `write` creates the attestation under XGlance's credential `XGlance` and schema `xglance-post-check`, with the token, verdict and price at the post as its fields.<br>
> **Check:** open [attestation 79C3Ax…gZ5](https://solscan.io/account/79C3Axpqrip1E4XFDHfFt5CFPBXxJr3ZRWHKV48C3gZ5?cluster=devnet) on Solscan. Its owner is the Solana Attestation Service, `22zoJM…4BdG`.

**10. Verify on Solana runs in the browser, against devnet**

> **Code:** [`verify.ts`](apps/web/src/lib/verify.ts)<br>
> **Look for:** `verifyProof` reads the attestation and its transaction from `api.devnet.solana.com`, and runs five checks: the account belongs to the Attestation Service, its nonce is the fingerprint, its signer, credential and schema are XGlance's, its fields match the record, and `createsAttestation` finds XGlance's signer paying for a CreateAttestation of that account.<br>
> **Check:** on [xglance.xyz/proofs](https://xglance.xyz/proofs/), open the browser's network panel and press **Verify on Solana**; the requests go to devnet.

**11. Saving can never spend real SOL**

> **Code:** `DEVNET_GENESIS_HASH` in [`attestation.ts`](apps/server/src/saves/attestation.ts)<br>
> **Look for:** before it signs anything, the API compares the RPC's genesis hash with devnet's and stops on any other network.

**12. Only a token the post names can be saved**

> **Code:** `create` in [`saves.ts`](apps/server/src/saves/saves.ts), [`post-embed.ts`](apps/server/src/x/post-embed.ts), [`post-page.ts`](apps/server/src/x/post-page.ts)<br>
> **Look for:** the API reads the post from X's embed service, refuses a post by another handle, and refuses unless the post's text, one of its links or one of its price cards names the token's address. The embed leaves out price cards, so those are read from the post's page on x.com; when that page cannot be read, the text and links alone decide.

**13. Data routes need a pass, and only the proofs answer any web page**

> **Code:** `verify` in [`passes.ts`](apps/server/src/passes.ts), the `cors` call in [`app.ts`](apps/server/src/app.ts)<br>
> **Look for:** every route except `/health`, the puzzle, the pass and the proofs needs `Authorization: Bearer <pass>`. `/v1/proofs` and `/v1/proofs/{postId}` allow any origin; other routes allow only `chrome-extension://` pages.<br>
> **Check:** the first command answers 401 `pass-required`; the second shows `access-control-allow-origin: *`; the third shows no such header.

```bash
curl -s -X POST https://api.xglance.xyz/v1/token-checks -H "content-type: application/json" -d '{"items":[]}'
curl -si https://api.xglance.xyz/v1/proofs -H "Origin: https://example.com" | grep -i access-control-allow-origin
curl -si -X OPTIONS https://api.xglance.xyz/v1/token-checks -H "Origin: https://example.com" -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin
```

**14. The wallet-lookup service is optional**

> **Code:** `wallets` in [`config.ts`](apps/server/src/config.ts), the `/v1/wallets/:handle` route in [`app.ts`](apps/server/src/app.ts), [`PosterPane.tsx`](apps/extension/src/components/token-check/PosterPane.tsx)<br>
> **Look for:** with `WALLETS_URL` and `WALLETS_KEY` empty the API starts, `/v1/wallets/{handle}` answers `lookupEnabled: false`, and the Poster tab says wallet lookup is off. Only each wallet's chain and address are passed on.<br>
> **Check:** this one needs your own keys: run `pnpm dev:server` with those two settings empty and the required ones filled in ([Run your own API](README.md#run-your-own-api)).

**15. Built during the hackathon**

> **Look for:** the first commit is dated 13 December 2026. The code was built locally during the hackathon before that commit, and the first proof of call was saved from that local build on 12 December; its date is in the README's [How it works](README.md#-how-it-works).

```bash
git log --reverse --format="%ad %s" --date=short | head -1
```

## <img src="assets/icons/gear.svg" width="18" height="18"> The XGlance API

Every route except `/health` is under `/v1`, and every response carries a `Request-Id` header. The types are in [`packages/shared/src/api.ts`](packages/shared/src/api.ts).

| Route | Answer |
|---|---|
| `POST /v1/puzzles` | A proof-of-work puzzle ([ALTCHA](https://altcha.org)) that takes about half a second on a desktop. |
| `POST /v1/passes` | Body `{ challenge, solution }`. A pass, `{ pass, expiresAt }`: a random ID, a 30-day expiry and an HMAC signature. |
| `POST /v1/token-checks` | Body `{ items: [{ postId, handle, mint }] }`, 1 to 3 items. `{ items }` with one result per item: `{ postId, mint, check }` or `{ postId, mint, error }`. |
| `GET /v1/tokens/{mint}/activity` | Holders over time and the 10 most profitable traders, or `tradersTracked: false` for a token CoinGecko ranks no traders of. |
| `POST /v1/post-trades` | Body `{ postId, mint, wallets }`, 1 to 3 addresses. Each wallet's trades and transfers of the token from 30 days before the post to 30 days after it, and what it holds now. |
| `GET /v1/big-trades/{postId}/{mint}` | Buys and sells of over $1,000 in all of the token's pools in the hour after the post, one per transaction. |
| `GET /v1/wallets/{handle}` | The wallets the X account linked itself, `{ wallets: [{ chain, address }], complete }`, or `lookupEnabled: false` without a wallet-lookup service. |
| `GET /v1/exchange-rates?currencies=eur,inr` | Units of each currency per US dollar. |
| `POST /v1/saves` | Body `{ postId, handle, mint }`. Saves the post's check on Solana devnet: 200 `saved`; 202 `pending` when it is stored but Solana has not confirmed it within 18 seconds; 503 `upstream-busy` when the post is still being read or its token checked then. The save goes on, and asking again returns it. |
| `GET /v1/saves/{postId}/{mint}` | The save as Solana shows it, `saved`, `unverified` or `pending`; a match is trusted for a minute before devnet is read again; 404 when it is not saved. |
| `GET /v1/proofs?before={n}` | No pass needed. `{ proofs, nextBefore, total }`: confirmed saves, newest first, 4 a page, with how many there are in all, each with its record, salt, attestation, transaction, whether X still shows the post, and the token's price now. Presence checks on X get at most 4 seconds; slower ones show on a later read. |
| `GET /v1/proofs/{postId}` | No pass needed. `{ proofs }`: the confirmed saves of one post, one per token it names, as in `/v1/proofs`, also after X removed the post; 404 when none is saved. The website opens it at `xglance.xyz/proofs/?post={postId}`. |
| `GET /health` | `{ "ok": true }`. |

Errors are RFC 9457 problem documents with a `code`: `invalid-request`, `pass-required`, `rate-limited` and `upstream-busy` (both with `Retry-After`), `upstream-unavailable`, `not-found`, `internal-error`.

**Limits**, all constants in [`apps/server/src/config.ts`](apps/server/src/config.ts), counted in the API's memory:

- **Per pass:** 100 CoinGecko calls a minute and 500 a day, and 300 requests a minute. Cached answers cost nothing.
- **Per network** (an IPv4 address or IPv6 /64): 300 CoinGecko calls a minute, 1,500 a day, 1,200 requests a minute, and 20 puzzles a minute; puzzles get harder for a network that asks for many in an hour.
- **All users together:** 450 CoinGecko calls a minute and 16,000 a day, below the CoinGecko plan's limits.
- **Saves:** 10 a day per pass, 30 per network and 300 in all, while the devnet key holds at least 0.01 SOL.

How the live API is hosted, and how to host your own, is in the README's [Deploying to a VPS](README.md#-deploying-to-a-vps).

## <img src="assets/icons/coins.svg" width="18" height="18"> How the CoinGecko API is used

All token data comes from the CoinGecko API, called only by the XGlance API.

| What the check shows | CoinGecko endpoint |
|---|---|
| Name, price now, supply, when it left its launch curve, top pools, and each top pool's unique buyers and sellers from 5 minutes to 24 hours | `/onchain/networks/solana/tokens/{mint}` |
| Mint and freeze authority, holder count and spread, GeckoTerminal score, the creator's wallet | `/onchain/networks/solana/tokens/{mint}/info` |
| Each pool's locked liquidity, launch curve, and USD bought and sold from 5 minutes to 24 hours | `/onchain/networks/solana/pools/multi/{pools}` |
| Top 10 holders | `/onchain/networks/solana/tokens/{mint}/top_holders` |
| Price at the moment of the post, and the big trades in the hour after it | `/onchain/networks/solana/tokens/{mint}/trades/range` |
| Price chart and peak since the post | `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Real or copy: the coin CoinGecko lists for the ticker, and CoinGecko's notice on it | `/search`, `/coins/{id}` |
| Other Solana tokens with the same ticker | `/onchain/search/pools` |
| Holders over time | `/onchain/networks/solana/tokens/{mint}/holders_chart` |
| Top traders | `/onchain/networks/solana/tokens/{mint}/top_traders` |
| The author's buys and sells around the post | `/onchain/networks/solana/wallets/{wallet}/trades` |
| The author's transfers, and trades another wallet signed for them | `/onchain/networks/solana/wallets/{wallet}/transfers` |
| What the author holds now | `/onchain/wallets/{wallet}/balances` |
| The price now on the proofs page | `/onchain/simple/networks/solana/token_price/{mints}` |
| Prices in your currency | `/exchange_rates` |

## <img src="assets/icons/shield.svg" width="18" height="18"> How Solana is used

- **Token addresses** come first from what X marks in the post: `$TICKER` tags and price cards, whose search links hold `solana:<address>` and whose logos hold the address in their path. When X marks none, they come from addresses in the post's text. A `$TICKER` alone is never looked up, because tickers are not unique on Solana.
- **Real liquidity** is measured in SOL, USDC and USDT, the assets a seller can actually take out.
- **Holders, traders, pools and trades** are Solana on-chain data served by CoinGecko.
- **Proof of call** is an attestation of the [Solana Attestation Service](https://github.com/solana-foundation/solana-attestation-service) on devnet. It holds the fingerprint of the saved post, the token, the verdict and the price at the post. The API's devnet key signs and pays, so users need no wallet.
- **Verify on Solana** runs five checks in the visitor's browser against Solana devnet: the attestation exists, its fingerprint matches the saved post, XGlance signed it, its token, verdict and price match the post, and XGlance's transaction created it.

| Devnet account | Address |
|---|---|
| XGlance signer | [`5eTbdQF2DkvjXW3ER73w55376EBFB5oUTdYHpZW6cfHV`](https://solscan.io/account/5eTbdQF2DkvjXW3ER73w55376EBFB5oUTdYHpZW6cfHV?cluster=devnet) |
| Credential `XGlance` | [`3jrM6CMbhokPxeTa2FS1r3kHHT3LcBVP6T4H4zJWpzK5`](https://solscan.io/account/3jrM6CMbhokPxeTa2FS1r3kHHT3LcBVP6T4H4zJWpzK5?cluster=devnet) |
| Schema `xglance-post-check` | [`85WwNA3U45vEnbwBvF7235oe2gXfpurci4kYkwAX8q76`](https://solscan.io/account/85WwNA3U45vEnbwBvF7235oe2gXfpurci4kYkwAX8q76?cluster=devnet) |
| Solana Attestation Service | [`22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG`](https://solscan.io/account/22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG?cluster=devnet) |

## <img src="assets/icons/house.svg" width="18" height="18"> Where to find each feature

| Feature | Code |
|---|---|
| The extension: content script on x.com, background, popup | [`apps/extension`](apps/extension/) |
| The XGlance API and its server setup | [`apps/server`](apps/server/) |
| The website and the proofs page | [`apps/web`](apps/web/) |
| Every field of a token check, with its meaning | [`packages/shared/src/api.ts`](packages/shared/src/api.ts) |
| Every CoinGecko call, and the only place the key is used | [`apps/server/src/coingecko/`](apps/server/src/coingecko/) |
| Real or copy | [`apps/server/src/token-check/origin.ts`](apps/server/src/token-check/origin.ts) |
| Price at the post, peak and chart | [`apps/server/src/token-check/price.ts`](apps/server/src/token-check/price.ts) |
| Claimed and real liquidity | [`apps/server/src/token-check/liquidity.ts`](apps/server/src/token-check/liquidity.ts), [`apps/extension/src/lib/liquidity.ts`](apps/extension/src/lib/liquidity.ts) |
| Holders over time and top traders | [`apps/server/src/token-check/activity.ts`](apps/server/src/token-check/activity.ts) |
| The author's trades around the post | [`apps/server/src/token-check/post-trades.ts`](apps/server/src/token-check/post-trades.ts) |
| Finding token addresses in posts | [`apps/extension/src/x-dom/`](apps/extension/src/x-dom/) |
| Saving a call on Solana | [`apps/server/src/saves/`](apps/server/src/saves/) |
| Checking a saved call in the browser | [`apps/web/src/lib/verify.ts`](apps/web/src/lib/verify.ts) |
| Passes and rate limits | [`apps/server/src/passes.ts`](apps/server/src/passes.ts), [`apps/server/src/limits.ts`](apps/server/src/limits.ts) |

## <img src="assets/icons/lock.svg" width="18" height="18"> Privacy

- **The API keeps only saved calls.** It stores nothing about the posts it checks. Only "Save on Solana" keeps a post, with its check, and never who saved it.
- **The API's own logs hold only its start and stop lines, errors and slow CoinGecko calls,** which can name a post, token or wallet address, but no pass or IP address. The reverse proxy in front of the live API may keep its own access log.
- **Saved calls are public** at [xglance.xyz/proofs](https://xglance.xyz/proofs/), and stay listed when the post leaves X.
- **The extension loads token logos from CoinGecko's image hosts** (coin-images.coingecko.com and assets.geckoterminal.com), which see the user's IP address.
- **The proofs page shows each author's current profile photo.** The visitor's browser asks FxTwitter's public API for it and loads it from X's image server, so both see the visitor's IP address; no referrer is sent.
- **A pass is not an account:** a random ID, an expiry and a signature.
- **History stays on your device**, in the browser's storage, and can be cleared in Settings.
- **The wallet-lookup service, when one is set up,** receives the author's handle, the pass ID and the user's IP address, so it can apply its own limits.
- XGlance never asks for a wallet, keys or a seed phrase.

## <img src="assets/icons/question.svg" width="18" height="18"> Glossary

| Term | Meaning |
|---|---|
| Token check | The line XGlance adds under a post, and the tabs it opens into. |
| Real or copy | Whether the token's address is the one CoinGecko lists for that ticker. A copy shares the ticker, not the address. |
| Claimed liquidity | The pools' reported reserves, which count the token at its own price. |
| Real liquidity | Only the SOL, USDC and USDT in the pools: what a seller could take out. Flagged as fake when claimed is over four times real. |
| Launch curve | A launchpad's bonding curve, which holds the liquidity until the token graduates. |
| Not reported | CoinGecko returned no value. It is neither a pass nor a fail. |
| Pass | What the extension sends instead of an account, earned by solving a puzzle and valid for 30 days. |
| Proof of call | A saved check: an attestation on Solana devnet, plus its post and salt on the proofs page. |
| Fingerprint | SHA-256 of the salt and the saved post. It sets the attestation's address, so a changed post finds no attestation. |
| Devnet | Solana's public test network: free to write to, holding no real value. |
