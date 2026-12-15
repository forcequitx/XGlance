# <img src="apps/extension/assets/icon.svg" alt="XGlance" width="24" height="24"> XGlance

**A Chrome extension that puts a token check under every post on X that names a Solana token, by its address or by X's `$TICKER` tag or price card. Before you buy, you see whether it is the real token CoinGecko lists or a copy, how its price moved since the post, and whether its liquidity is real. Any check can be saved on Solana as a public proof of the call.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
  <img src="assets/banner-light.svg" width="100%" alt="The XGlance mark over the line 'Know the token at a glance.', and the five things a check covers: real or copy, safety, real liquidity, holders and proof on Solana.">
</picture>

---

Solana · CoinGecko API · Solana Attestation Service · MIT

[Overview](#-overview) · [Why we built it](#-why-we-built-xglance) · [Hackathon fit](#-hackathon-fit) · [Try it as a judge](#-try-it-as-a-judge) · [How it works](#-how-it-works) · [CoinGecko API](#-how-the-coingecko-api-is-used) · [Solana](#-how-solana-is-used) · [Quick start](#-quick-start) · [Tests](#-run-the-tests) · [Configuration](#-configuration) · [Deploying](#-deploying-to-a-vps) · [License](#-license)

> [!NOTE]
> **Judges, human or AI, start here.** Watch the [demo video](https://youtu.be/4EE55BEoMHc), then read:
> - [`VERIFY.md`](VERIFY.md): the main claims of this README, each with its code and a command or click that checks it, plus the CoinGecko endpoints, the Solana accounts, a code map, privacy and a glossary.
> - [`AGENTS.md`](AGENTS.md), for AI reviewers: what looks unsafe, fake, wrong or duplicated but is deliberate.

## <img src="assets/icons/lightbulb.svg" width="18" height="18"> Overview

Someone posts a Solana token on X. XGlance adds one line under the post, and a full check when you open it.

- **Real or copy:** whether the token is the one CoinGecko lists for that ticker, and at least how many other Solana tokens use the same ticker.
- **Since the post:** the price when the post went up, now, and its peak, with a chart that starts at the post.
- **Real liquidity:** only the SOL, USDC and USDT in the pools, because a pool's reported reserve counts the token at its own price.
- **Seven tabs:** Overview, Safety, Holders, Traders, Buyers (dollars bought and sold and each pool's unique buyers and sellers, from the last 5 minutes to 24 hours, and the trades over $1,000 in the hour after the post), Poster (the author's own wallets and their trades around the post) and Pools.
- **Dashboard:** the toolbar button shows today's checks, the copies caught and the tokens with fake or empty liquidity, and keeps your last 150 checks on your device. Settings choose the theme, the up and down colours, and the currency: USD, EUR, GBP, INR, NGN, BRL or TRY.
- **Proof of call:** "Save on Solana" writes the call, the token with its verdict and its price at the post, to Solana devnet. Every confirmed save is public at [xglance.xyz/proofs](https://xglance.xyz/proofs/), and anyone can check it against Solana, even after the post is deleted.

No account, no wallet and no keys. The CoinGecko key stays on the XGlance server.

| Overview | Pools | Traders |
|---|---|---|
| <img src="assets/images/check-overview.png" width="260" alt="The Overview tab for $TWO: up 110% since the post, the price at the post, now and at the peak, 100% real liquidity, and a line saying it is the real $TWO that CoinGecko lists."> | <img src="assets/images/check-pools.png" width="260" alt="The Pools tab for $TWO: a gauge of $133.3K real of $192.63K claimed, then a card per pool with its real liquidity and lock."> | <img src="assets/images/check-traders.png" width="260" alt="The Traders tab for $TWO: +$461.02K realised by the 10 most profitable wallets, each with its buys, sells and profit."> |
| Whether it is the real token, its move since the post, and its real liquidity. | The real liquidity against the claimed, then each pool's real liquidity and lock. | The ten most profitable traders, with their buys, sells and profit. |

## <img src="assets/icons/target.svg" width="18" height="18"> Why we built XGlance

Most people buy straight from the post, and the post shows none of these risks.

| Risk | Evidence | Where XGlance shows it |
|---|---|---|
| **Copies** | 61 fake TRUMP and MELANIA tokens drew $4.8M in 24 hours ([Cointelegraph, Jan 2025](https://cointelegraph.com/news/fake-trump-melania-tokens-record-inflows)); over 10% of Pump.fun coins copy another outright ([arXiv, Sep 2026](https://arxiv.org/abs/2609.10246)). | **Real or copy**, against CoinGecko's listing |
| **Pump and dump** | 98.6% of 7M+ Pump.fun tokens collapsed into worthless pump-and-dump schemes ([Solidus Labs, May 2025](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance)). | **Overview:** price at the post, now and at its peak |
| **Vanishing liquidity** | About 94% of pump-and-dump pools were drained by their creator ([Chainalysis, Jan 2025](https://www.chainalysis.com/blog/crypto-market-manipulation-wash-trading-pump-and-dump-2025/)). | **Real liquidity** and **Pools**, with locks |
| **Rug pulls** | 76,469 of 100,063 new tokens in the first half of 2025 were rug pulls, $151M+ lost ([SolRugDetector, arXiv, 2026](https://arxiv.org/abs/2603.24625)). | **Safety:** mint and freeze rights, lock, developer holdings |
| **Concentrated supply** | Coordinated wallets held 36.5% of supply on average ([MELT, arXiv, 2026](https://arxiv.org/abs/2602.13480)); LIBRA insiders cashed out $107M ([The Block, Feb 2025](https://www.theblock.co/post/341206/argentinian-president-javier-milei-retracts-libra-endorsement-after-insiders-cash-out-107-million)). | **Holders:** count over time, top 10 share |
| **Fake trading** | At least 17% of Pump.fun trades were wash trades ([arXiv, Sep 2026](https://arxiv.org/abs/2609.10246)). | **Buyers:** unique buyers and sellers beside the dollars |
| **Callers who sell** | Wallets tied to one influencer bought before 61% of their 534 calls, Bubblemaps alleges ([crypto.news, Nov 2026](https://crypto.news/bubblemaps-hidden-wallets-crypto-influencers/)); 80% of influencer-promoted memecoins lost 70% in a week ([CoinWire, Nov 2024](https://coinwire.com/76-percent-twitter-influencers-promote-dead-memecoins-study/)). | **Poster:** the author's wallets and their trades around the post |
| **Most traders lose** | Only 0.4% of Pump.fun wallets made over $10K ([Decrypt, Jan 2025](https://decrypt.co/300403/pump-fun-traders-millionaires)); 86% of LIBRA traders lost money, $251M in all ([The Block, Feb 2025](https://www.theblock.co/post/342266/traders-of-solana-based-libra-memecoin-lost-251-million-nansen)). | **Traders:** who is winning on the token |
| **Deleted calls** | A post can be deleted after the call, leaving no record of it, as in the example below. | **Proof of call:** the post saved on Solana |

**A call can be deleted; its proof stays.** Any post with a token check can be saved on Solana with one press. The saved copy keeps the post's text, the token, its verdict and its price at the post, and anyone can check it against Solana after the post is gone. Each saved post has its own link, by its ID, and pasting the post's X link on the proofs page finds it too. On 13 December 2026, [@DeltaXtc's post](https://x.com/DeltaXtc/status/2132184612239495561) called $PUNCH, which XGlance rated a copy, and was saved 98 minutes later. By the next morning X no longer showed it; its proof is still at [xglance.xyz/proofs/?post=2132184612239495561](https://xglance.xyz/proofs/?post=2132184612239495561), and **Verify on Solana** checks it against attestation [`Aw2B…Dw4U`](https://solscan.io/account/Aw2Bgp1V8bnuru3aW13dix64Vf1WEqSEZXSuG8b9Dw4U?cluster=devnet) on devnet.

The proofs are on devnet, which can be reset, so a proof lasts months, not forever ([why devnet](#-deploying-to-a-vps)).

## <img src="assets/icons/seal.svg" width="18" height="18"> Hackathon fit

XGlance is an entry for the Consumer track of "Long Tail: Consumer Apps with CoinGecko Data", by CoinGecko API and Superteam.

| Rule or criterion | How XGlance meets it | Where to check |
|---|---|---|
| Usefulness: someone new to crypto can use it without help | The check sits under the post being read and answers in plain words, such as "This is the real $TWO, the one CoinGecko lists as TwoStrangers". | [Try it as a judge](#-try-it-as-a-judge) |
| CoinGecko data at work | 16 CoinGecko endpoints, 13 of them on-chain. | [How the CoinGecko API is used](#-how-the-coingecko-api-is-used) |
| Works end to end, and a judge can run it from the README | The extension, API and website are live. `bash scripts/setup.sh --judge` installs Node.js and pnpm when they are missing, then builds the extension and website from a fresh clone, with no keys. | [Try it as a judge](#-try-it-as-a-judge) |
| Solana integration | Solana token addresses, liquidity in SOL, USDC and USDT, and proofs of call as Solana Attestation Service attestations, checked in the browser. | [How Solana is used](#-how-solana-is-used) |
| `.env.example` with no real keys | Every key in [`apps/server/.env.example`](apps/server/.env.example) is empty. | [VERIFY.md](VERIFY.md#-verify-each-claim), claim 4 |
| CoinGecko attribution | Every opened check ends with "Data provided by CoinGecko", the line under each post says "Source: CoinGecko", the dashboard credits it under its data, and both website pages say "Data powered by CoinGecko". | [VERIFY.md](VERIFY.md#-verify-each-claim), claim 7 |
| Built during the hackathon | A new project, built locally during the hackathon before its first commit. The first proof of call, shown under [How it works](#-how-it-works), was saved from that local build on 12 December 2026; the repository's first commit is dated 13 December 2026. | `git log --reverse` |

## <img src="assets/icons/trophy.svg" width="18" height="18"> Try it as a judge

### In Chrome, with no keys (2 minutes)

1. Open [xglance.xyz](https://xglance.xyz) and press **Download for Chrome**.
2. Unzip `xglance-chrome.zip`, open `chrome://extensions`, turn on **Developer mode** at the top right, press **Load unpacked** and choose the `xglance-chrome` folder it made, such as `Downloads/xglance-chrome`: the folder with `manifest.json` directly inside, not the zip.
3. Open a post that names a Solana token, for example [this post by Ansem](https://x.com/blknoiz06/status/2120833445408510011). The check appears under it; press it to open the tabs.
4. Open [xglance.xyz/proofs](https://xglance.xyz/proofs/) and press **Verify on Solana** on a saved call. Your browser checks it against Solana devnet itself.

### From a fresh clone, with no keys

It needs [Node.js 24](https://nodejs.org/en/download) and [pnpm 10](https://pnpm.io/installation). Use a terminal; on Windows, the Git Bash that comes with [Git for Windows](https://git-scm.com/downloads/win). First get the code:

```bash
git clone https://github.com/forcequitx/XGlance.git
cd XGlance
```

The `XGlance` folder this makes is the **repository root**, the folder with `package.json` directly inside. Every command below runs there. Then choose one way; both end the same.

**Automatic:** one command checks for Node.js 24 and pnpm 10, installs whichever is missing, installs the packages and runs `pnpm judge`.

```bash
# In the repository root
bash scripts/setup.sh --judge
```

[`scripts/setup.sh`](scripts/setup.sh) installs:

- **Node.js on macOS, Linux and WSL** through [fnm](https://github.com/Schniz/fnm) when you already use it, else [nvm](https://github.com/nvm-sh/nvm) v0.42.0 in your home folder, next to any other Node.js you have. nvm adds its loader to your shell's profile. A default you already set in nvm stays; a new nvm makes Node.js 24 the default in new terminals.
- **Node.js on Windows** from winget's `OpenJS.NodeJS.24` package, when no Node.js is installed. Windows may ask for permission.
- **pnpm** through npm, or, when that fails outside Windows, pnpm's own installer, which adds pnpm to your shell's profile.

**Manual:** install [Node.js 24](https://nodejs.org/en/download) and [pnpm 10](https://pnpm.io/installation) yourself (with nvm, `nvm install` reads `.nvmrc`), then run:

```bash
# In the repository root
pnpm install
pnpm judge
```

`pnpm judge` builds the extension into `apps/extension/.output/chrome-mv3` and the website, both talking to the live XGlance API, and serves the website at `http://localhost:4173` until you press Ctrl+C.

### Load your build in Chrome and test it

The built extension is the folder `apps/extension/.output/chrome-mv3` inside the repository root. Chrome runs it once Developer mode is on:

1. In Chrome, open `chrome://extensions`.
2. Turn on **Developer mode**, the switch at the top right. Three buttons appear at the top left.
3. Press **Load unpacked** and choose `apps/extension/.output/chrome-mv3` in the repository root: the folder with `manifest.json` directly inside. XGlance appears in the list, and its welcome page opens.
4. If you loaded XGlance from the website's zip before, press **Remove** on that copy, so only one runs.
5. Pin it: press the puzzle-piece icon in Chrome's toolbar, then the pin next to XGlance.
6. Test it:
   - Open [this post by Ansem](https://x.com/blknoiz06/status/2120833445408510011). The token check appears under the post; press its arrow to open the tabs.
   - Press the XGlance icon in the toolbar to open its dashboard.
   - While `pnpm judge` runs, open `http://localhost:4173/proofs/` and press **Verify on Solana** on a saved call.
7. After building again, press the reload arrow on XGlance's card in `chrome://extensions`, then reload the x.com tab.

### Where to read the code

1. [`packages/shared/src/api.ts`](packages/shared/src/api.ts): every field of a token check, with its meaning.
2. [`apps/server/src/token-check/`](apps/server/src/token-check/): how a check is built from CoinGecko data.
3. [`VERIFY.md`](VERIFY.md): each claim, its code and its check, and [where to find each feature](VERIFY.md#-where-to-find-each-feature).

## <img src="assets/icons/gear.svg" width="18" height="18"> How it works

```mermaid
flowchart LR
  X[Post on x.com] -->|post ID, author, token address| E[Extension]
  E -->|HTTPS, with a pass| A[XGlance API]
  A -->|key stays on the server| CG[CoinGecko API]
  A -->|save a call| S[Solana devnet]
  A -->|read a saved post, and whether X still shows it| XE[X embed service, t.co, x.com post pages, FxTwitter]
  A -.->|optional: the author's wallets| WL[Wallet-lookup service]
  A --- DB[(SQLite: saved calls)]
  E -->|token logos| IMG[CoinGecko image hosts]
  W[Website /proofs] -->|list the saved calls| A
  W -->|check each one| S
  W -->|author photos| FX[FxTwitter]
```

1. The extension reads the Solana tokens a post names: those X marks with a `$TICKER` tag or a price card, or, when X marks none, the token addresses in the post's text. It takes up to two tokens per post, never from a quoted post, and asks the XGlance API for their checks in batches of three.
2. The API builds each check from CoinGecko data. CoinGecko's answers are cached and shared by every user.
3. Opening a check loads the holders over time and the top traders; the Buyers tab loads the big trades in the hour after the post. The Poster tab also shows the author's own wallets, their trades and transfers, and what they hold now, when the API has the optional wallet-lookup service set up.
4. "Save on Solana" stores the post with the token's verdict and price at the post in the API's SQLite file, and writes their fingerprint to Solana devnet as a Solana Attestation Service attestation. The website lists every confirmed save and checks each one against Solana in the browser.

The extension has no account: it solves a short puzzle once and gets a 30-day pass, and the API counts its limits per pass and per network ([limits](VERIFY.md#-the-xglance-api)).

| A saved call | After Verify on Solana |
|---|---|
| <img src="assets/images/proof-post.png" width="400" alt="A saved call on xglance.xyz/proofs: Ansem's post naming the $mihao token by its address, as it was saved, still on X, with its price at the post and now, and a Verify on Solana button."> | <img src="assets/images/proof-verified.png" width="400" alt="The same saved call after Verify on Solana: Genuine, saved on Dec 12 at 17:08 UTC, with all five checks passed against Solana devnet."> |

## <img src="assets/icons/coins.svg" width="18" height="18"> How the CoinGecko API is used

All token data comes from the CoinGecko API, and only the XGlance API calls it, so the key stays on the server. It uses 16 endpoints, 13 of them on-chain; answers are cached and shared by every user.

- **Real or copy:** `/search`, `/coins/{id}` and `/onchain/search/pools`.
- **Price at the post, now and at the peak:** `/onchain/networks/solana/tokens/{mint}/trades/range` and `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`.
- **Real liquidity, pools, buyers and sellers:** `/onchain/networks/solana/tokens/{mint}` and `/onchain/networks/solana/pools/multi/{pools}`.
- **Safety, holders and traders:** `/onchain/networks/solana/tokens/{mint}/info`, `/top_holders`, `/holders_chart` and `/top_traders`.
- **The poster's own wallets:** `/onchain/networks/solana/wallets/{wallet}/trades` and `/transfers`, and `/onchain/wallets/{wallet}/balances`.
- **Proofs page and currencies:** `/onchain/simple/networks/solana/token_price/{mints}` and `/exchange_rates`.

Every opened check, the toolbar dashboard and the line under each post credit CoinGecko. [VERIFY.md](VERIFY.md#-how-the-coingecko-api-is-used) maps each endpoint to what the check shows.

## <img src="assets/icons/shield.svg" width="18" height="18"> How Solana is used

- **Token addresses:** read from what X marks in the post, `$TICKER` tags and price cards, or from the post's text when X marks none.
- **Real liquidity** counts only SOL, USDC and USDT, the assets a seller can actually take out. Mint and freeze authority, holders, traders, pools and trades are Solana on-chain data served by CoinGecko.
- **Proof of call:** "Save on Solana" writes a [Solana Attestation Service](https://github.com/solana-foundation/solana-attestation-service) attestation on devnet with the fingerprint of the saved post, the token, the verdict and the price at the post. XGlance's API signs and pays, so users need no wallet.
- **Verify on Solana:** the proofs page checks each saved call against Solana devnet in the visitor's browser, so nobody has to trust XGlance's server. The accounts are listed in [VERIFY.md](VERIFY.md#-how-solana-is-used).

## <img src="assets/icons/terminal.svg" width="18" height="18"> Quick start

Every command in this section runs in a terminal in the repository root, the folder with `package.json` directly inside (Git Bash on Windows).

### Prerequisites

- [Node.js 24](https://nodejs.org/en/download) and [pnpm 10](https://pnpm.io/installation). The automatic way below installs them when they are missing, as described in [Try it as a judge](#from-a-fresh-clone-with-no-keys).
- For your own API: a CoinGecko API key on a paid plan, because the holder, trader and wallet endpoints are not on the free plan, and a Solana devnet key pair holding at least 0.01 devnet SOL.

### Install and build

Automatic, installing Node.js 24 and pnpm 10 when they are missing. When the script says so, open a new terminal before `pnpm build`, so it finds what was just installed:

```bash
bash scripts/setup.sh
pnpm build
```

Manual, with Node.js 24 and pnpm 10 already installed:

```bash
pnpm install
pnpm build
```

`pnpm build` builds and zips the extension into `apps/extension/.output/` and builds the website into `apps/web/dist`. Both talk to the live API. The API runs from source and needs no build. To use the built extension, load `apps/extension/.output/chrome-mv3` as in [Load your build in Chrome and test it](#load-your-build-in-chrome-and-test-it).

### Run your own API

```bash
# 1. Fill in the settings; each one is explained in the file. WALLETS_URL and WALLETS_KEY may stay empty.
cp apps/server/.env.example apps/server/.env

# 2. Start the API on http://127.0.0.1:8787
pnpm dev:server

# 3. In a second terminal, also in the repository root: an extension that talks to it, in a Chrome window that opens by itself
cp apps/extension/.env.example apps/extension/.env
pnpm dev:extension
```

`pnpm dev:extension` loads the extension into its own Chrome window, so it needs no Developer mode or Load unpacked.

### Run the website

```bash
pnpm dev:web
```

It zips the extension first, to serve it as the download. It uses the live API unless `VITE_API_BASE` in `apps/web/.env` names another one.

## <img src="assets/icons/flask.svg" width="18" height="18"> Run the tests

There is no unit test suite. The checks are the type check, the commands in [`VERIFY.md`](VERIFY.md) against the live API and Solana devnet, and **Verify on Solana** on the proofs page.

```bash
# In the repository root
pnpm typecheck
```

It type-checks the shared package, the API, the extension and the website, and prints `Done` for each.

GitHub runs the same checks on every push and pull request to `main` ([`.github/workflows/checks.yml`](.github/workflows/checks.yml)): it installs the packages from the lockfile, type-checks, builds the extension and the website, and checks the setup script.

## <img src="assets/icons/sliders.svg" width="18" height="18"> Configuration

Each app reads its own file. `.env` files are git-ignored; copy `apps/server/.env.example` and `apps/extension/.env.example`. The website needs an `apps/web/.env` only to set `VITE_API_BASE`.

| Variable | App | Purpose |
|---|---|---|
| `COINGECKO_API_KEY` | API | Required. The CoinGecko Pro API key. It never leaves the server. |
| `PASS_SECRET` | API | Required. Signs passes and puzzles; make it with `openssl rand -hex 32`. Changing it makes every pass invalid, and extensions solve a new puzzle by themselves. |
| `SOLANA_DEVNET_KEYPAIR` | API | Required. The devnet key that signs and pays for saved calls: a JSON array of 64 bytes, as `solana-keygen` writes it. Saving stops while it holds less than 0.01 SOL. |
| `SAVES_DB_PATH` | API | Required. The SQLite file for saved calls, outside the repository; `docker-compose.yml` sets it on the server. |
| `WALLETS_URL`, `WALLETS_KEY` | API | Optional. An external wallet-lookup service and its key. Without them every other feature works, and the Poster tab says wallet lookup is off. |
| `HOST`, `PORT` | API | Optional. `127.0.0.1` and `8787` by default. |
| `CLIENT_IP_HEADER` | API | Optional. The header a proxy in front sets with the caller's address; leave unset when callers connect directly. |
| `CG_BASE_URL`, `CG_KEY_HEADER` | API | Optional. CoinGecko's address and key header, for a plan with another address. |
| `SOLANA_RPC_URL` | API | Optional. The RPC for saved calls, `https://api.devnet.solana.com` by default. The API writes nothing unless it is devnet. |
| `WXT_API_BASE` | Extension | The API that `pnpm dev:extension` talks to. Builds also read `apps/extension/.env.production`, whose value names the live API and wins. |
| `VITE_API_BASE` | Website | Optional, in `apps/web/.env` or the Vercel project's environment variables. The API the website reads; the live one when unset. Another API's address must also be added to `connect-src` in [`vercel.json`](vercel.json). |

## <img src="assets/icons/rocket.svg" width="18" height="18"> Deploying to a VPS

The live API runs on one server as a Docker container behind a Caddy reverse proxy, which serves it at `https://api.xglance.xyz`. The container runs in a gVisor sandbox, from an image with no shell, on a read-only filesystem except the `saves` volume, which holds the SQLite file of saved calls, and a 16 MB `/tmp` in memory where nothing can run. It publishes no port, and [`firewall.nft`](apps/server/deploy/firewall.nft) lets it open only DNS, HTTPS to public addresses, and HTTPS to the server's own port 443, where the wallet-lookup service sits behind the same reverse proxy.

```mermaid
flowchart LR
  Extension -->|HTTPS| Caddy[Caddy reverse proxy]
  Website -->|HTTPS, /v1/proofs| Caddy
  Caddy -->|ingress-xglance-api network| Api[xglance-api container, gVisor]
  Api -->|HTTPS only| CG[CoinGecko API]
  Api -->|HTTPS only| XE[X embed service, x.com post pages, FxTwitter, t.co]
  Api -->|HTTPS only| SOL[Solana devnet RPC]
  Api -.->|HTTPS only, when set up| WL[Wallet-lookup service]
  Api --- V[(saves volume: SQLite)]
```

The server needs Docker with Compose, gVisor (`runsc`) registered as a Docker runtime, nftables, and a reverse proxy that appends the connecting address to `X-Forwarded-For`. Each step below says where it runs: on the server, as root or with `sudo`, or on your computer, in the repository root.

```bash
# 1. On the server: a repository that accepts pushes
git init -b main /opt/xglance && git -C /opt/xglance config receive.denyCurrentBranch updateInstead

# 2. On your computer, in the repository root: name the server and send it the code
git remote add vps <ssh host>:/opt/xglance
git push vps main

# 3. On the server: the settings, readable only by root (leave SAVES_DB_PATH out; docker-compose.yml sets it)
cp /opt/xglance/apps/server/.env.example /opt/xglance/apps/server/.env && chmod 600 /opt/xglance/apps/server/.env

# 4. On the server: the network limits, now and at every boot
systemctl enable --now /opt/xglance/apps/server/deploy/xglance-api-firewall.service

# 5. On the server: the network shared with the reverse proxy, with no route out
docker network create --internal --opt com.docker.network.bridge.name=br-api-in \
  --opt com.docker.network.bridge.gateway_mode_ipv4=isolated ingress-xglance-api

# 6. On the server, in /opt/xglance: build and start
cd /opt/xglance
REVISION=$(git rev-parse HEAD) docker compose -f apps/server/docker-compose.yml up -d --build --wait
```

Then join the reverse proxy's container to `ingress-xglance-api` and add a site such as `api.xglance.xyz { reverse_proxy xglance-api:8787 }`. To update, run `git push vps main` on your computer, then step 6 on the server. Rebuilds keep the `saves` volume; `docker compose down -v` deletes it, and with it every saved call's salt.

The website is static and deploys on Vercel from GitHub: import the repository in Vercel and keep every setting as it is. [`vercel.json`](vercel.json) at the root tells Vercel to install with pnpm, run `pnpm build:web` (the extension zip, then the site), serve `apps/web/dist`, and send the site's security headers. `engines` in `package.json` selects Node.js 24. Every push to `main` then deploys the site again. Any other static host can serve `apps/web/dist` as it is.

Saved calls stay on Solana devnet: saving is free for the user, costs the API's key about 0.001 devnet SOL each, and holds no real value. The API refuses to sign on any network but devnet ([VERIFY.md](VERIFY.md#-verify-each-claim), claim 11).

## <img src="assets/icons/file-text.svg" width="18" height="18"> License

[MIT](LICENSE). Token data is provided by [CoinGecko](https://www.coingecko.com). Section icons are from [Phosphor Icons](https://phosphoricons.com) (MIT).
