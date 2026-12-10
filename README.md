<p align="center">
  <img src="docs/media/banner.png" alt="PNL Social: a real trade, as a live case you can post anywhere" width="100%" />
</p>

<h1 align="center">PNL Social: live trade cases</h1>

<p align="center"><b>Long Tail entry · Track: Analytics, Data &amp; Media</b></p>

<p align="center">
  <b>A trader's real trade, as a 3D case that stays live wherever it is posted.</b><br />
  Solana coins marked to market by CoinGecko. Embeddable in any website, a Telegram Mini App, a Discord card.
</p>

<p align="center">
  <b><a href="https://cases.pnl.social">Live demo: cases.pnl.social</a></b> ·
  <a href="#run-it">Run it</a> ·
  <a href="#embed-a-case">Embed a case</a> ·
  <a href="#how-coingecko-is-used">CoinGecko</a> ·
  <a href="https://pnl.meme">pnl.meme</a>
</p>

<p align="center">
  <img src="docs/media/case-replay.gif" alt="The embedded case plays Aurelius's STONK buy from its entry, then lands on the live figure from CoinGecko; the line under it waits and then reads the same figure" width="320" /><br />
  <sub>The embed in motion, recorded on cases.pnl.social on 11 December: the case plays the trade from its entry, then lands on CoinGecko's live market cap, and the line under it names that same figure.</sub>
</p>

<p align="center">
  <img src="docs/media/case-page-live.png" alt="Aurelius's STONK buy on its own page, marked to CoinGecko's market cap, with its one-line reading, the CoinGecko credit under it, and the coin since the trade: holders, top-10 share, GeckoTerminal score" width="720" /><br />
  <sub>Aurelius's STONK buy at <a href="https://cases.pnl.social/case/pump-aurelius-stonk">cases.pnl.social</a>, marked to CoinGecko's market cap on 10 December (10:06 UTC: up $161K, +38%). Under the case: what the trade means, in one line that moves with the market. Beside it: the coin since the trade, and the ways to pass the case on.</sub>
</p>

---

## What it is

Traders share wins as screenshots. A screenshot is dead the moment it is posted: you can't tell if the trade is still
open, what the coin did since, or who the trader is, and there is nothing to tap.

A **PNL case** is the trade itself, rendered as a 3D object:

- **Who** made it (the trader, their rank), **what** (the coin, buy or short, the size), **the result** in dollars and
  percent, and the **price path** from before the entry to now.
- **Live.** A Solana coin case reads the coin's market from **CoinGecko** every 10 seconds while it is on screen. The
  chart runs on from the trade to the latest price and the profit counts with it. A perps case follows the position on
  Hyperliquid while the trader holds it; once it is closed, the page says so and the case stays the trade as PNL read it.
- **Said in one line.** Under the case, a plain sentence says what the trade means, worked out from the case's own
  figures and updated with every live read: "Aurelius bought STONK at a $44.2M market cap. At $57.1M, the $419K buy is
  up $123K (+29%)."
- **Six keys on the case itself**: BUY / SELL (or LONG / SHORT), PLAYER PASS, FOLLOW, COPY TRADER and SHARE. Each one
  takes the viewer to the place to act on what they just saw: the coin's trade ticket on PNL, the trader's page, copy
  trading.
- **Posted anywhere**: its own page with a link preview, an `<iframe>` for any website, a Telegram post that opens the
  live case as a Mini App, a Discord card.

## Built for Long Tail (1 to 15 December 2026)

PNL ([pnl.meme](https://pnl.meme)), its trader data and its trade ticket existed before the hackathon. The trade case
and everything in this repository were written during it: developed from 4 December in our private repository and
published here, without that history, on 8 December. What it holds:

| Built during the hackathon | Where |
| --- | --- |
| The keyed 3D case: the case grown at its foot with six physical keycaps (three.js), press, hover and keyboard focus | [`src/case/keyed.ts`](src/case/keyed.ts), [`src/case/keys.ts`](src/case/keys.ts) |
| **Live CoinGecko marking** of Solana coin cases, with the chart joined to the coin's hourly candles since the trade | [`src/case/live-coin.ts`](src/case/live-coin.ts), [`src/market/`](src/market) |
| **CoinGecko price paths**: each case's chart is built from CoinGecko 5-minute candles over the 24 hours before the trade | [`scripts/build-cases.ts`](scripts/build-cases.ts) |
| **The one-line reading** of each case, recomputed from every live CoinGecko read | [`src/showcase/cases.ts`](src/showcase/cases.ts) (`meaning`) |
| The embeddable case: a page made for `<iframe>`, allowed in any frame, keys open PNL in a new tab | [`src/pages/embed/case/[id].astro`](src/pages/embed/case/%5Bid%5D.astro) |
| The Telegram post: the case straight on, LIVE opens it as a Mini App, BUY and SHARE under it | [`scripts/telegram-post.ts`](scripts/telegram-post.ts) |
| The Discord card: the case's picture with its keys as Discord link buttons | [`src/case/keys-cases.ts`](src/case/keys-cases.ts) (`discordEmbed`) |
| A small Cloudflare Worker that serves the site and a cached CoinGecko door for the browser, live at [cases.pnl.social](https://cases.pnl.social) | [`worker/index.ts`](worker/index.ts), [`wrangler.jsonc`](wrangler.jsonc) |

## How CoinGecko is used

CoinGecko's on-chain (GeckoTerminal) API is the market data under every Solana case. The key stays on the server: the
browser only talks to this site's own `/api/market/*` door, which calls CoinGecko and caches the answer at the edge.

| Endpoint | What the case does with it | When |
| --- | --- | --- |
| `GET /onchain/networks/solana/tokens/{mint}` | Price, market cap (FDV when the cap is not reported), 24 h volume, the coin's image. The case's NOW, its profit and its return are worked out from the market cap. | Every 10 s while a case is visible ([`live-coin.ts`](src/case/live-coin.ts)) |
| `GET /onchain/networks/solana/tokens/{mint}/ohlcv/hour` | The hourly closes since the trade, joined to the case's chart so the line runs from the entry to the live price. | Once, when a case goes live |
| `GET /onchain/networks/solana/tokens/{mint}/ohlcv/minute?aggregate=5` | The 24 hours of 5-minute closes before the trade: the chart each case is drawn with. | At build time ([`build-cases.ts`](scripts/build-cases.ts)) |
| `GET /onchain/networks/solana/tokens/{mint}/info` | "The coin since the trade" beside a coin case: holders now, the share the ten largest holders hold, GeckoTerminal's score, and whether anyone can still mint or freeze. | Once, when a case page opens ([`coin-holders.ts`](src/case/coin-holders.ts)), cached 5 min |
| `GET /onchain/networks/solana/tokens/{mint}/holders_chart?days=7` (30 for an older trade) | The holder count nearest the trade, so the page says how many holders the coin gained or lost since the trader bought. | With the info |

Every coin case credits CoinGecko right under its figures ("Data provided by CoinGecko", linked), on its own page and
inside every embed; a perps case credits Hyperliquid the same way.

Two details that matter for memecoins:

- **Market caps, not prices.** Memecoin traders read entries as market caps ("bought at $3.2M"). Candle closes are
  turned into caps with the coin's supply (CoinGecko's cap over its price).
- **One supply count.** A market cap is price times supply, and the venue a trader used can count a coin's supply
  differently from CoinGecko. Each case stores the ratio of the two counts, read at the moment of the trade
  (`gecko.capScale` in [`trades.json`](src/case/trades.json)), and multiplies every live CoinGecko cap by it, so the
  entry, the path and the live figure are measured with one supply. Example, STONK: the trader's venue showed a
  $44.19M cap at the buy, CoinGecko's cap for the same moment was $33.47M, so `capScale` is 44.19 / 33.47 = 1.32018.
  When CoinGecko reads $45.86M later, the case shows 45.86 × 1.32018 = $60.55M, and the result is 60.55 / 44.19 − 1 =
  +37%, the same move CoinGecko's own figures give (45.86 / 33.47 − 1).

Free Demo keys work (`COINGECKO_PLAN=demo`): a token's own OHLCV is a paid endpoint, so a Demo key reads the same bars
from the token's most liquid pool (`/onchain/networks/solana/pools/{pool}/ohlcv`, priced as the token). Pro and Analyst
keys use `pro-api` (`COINGECKO_PLAN=pro`) and fall back to the pool if the plan refuses token OHLCV. The holders chart
is a paid read (Analyst and up): on a Demo key the page shows the holders now without the change since the trade, and
when the info cannot be read at all the block stays hidden.

## How Solana is used

Every spot case is a Solana token, identified by its **mint address** (validated as base58, 32 to 44 characters, before
any request leaves the server). The case's market comes from the token's Solana pools as CoinGecko's on-chain API
reports them, and its BUY and SELL keys open that mint's trade ticket on [pnl.meme](https://pnl.meme), where the trade
is signed by the viewer's own Solana wallet.

## The cases in this repository

Five real trades, published with their traders' public handles:

| Case | Trade | Data |
| --- | --- | --- |
| `perps-blknoiz06-btc` | BTC short, 10x | Hyperliquid position |
| `fomo-tvmx-job` | JOB spot buy | CoinGecko (Solana) |
| `fomo-midmighty-si` | SI spot buy | CoinGecko (Solana) |
| `fomo-niuniu255431-claudia` | CLAUDIA spot buy | CoinGecko (Solana) |
| `pump-aurelius-stonk` | STONK spot buy | CoinGecko (Solana) |

<p align="center">
  <img src="docs/media/site-home.png" alt="The five cases on the front page, each with its figures as read on 3 December; a case's own page is live" width="860" /><br />
  <sub>The front page shows each case as it was read on 3 December. A case's own page, and every embed, is live.</sub>
</p>

## Embed a case

Paste this in any page to frame Aurelius's live STONK case from the demo site (a local build serves the same path at
`http://127.0.0.1:4321`):

```html
<iframe src="https://cases.pnl.social/embed/case/pump-aurelius-stonk"
  width="420" height="700" style="border:0;max-width:100%" loading="lazy"
  allow="clipboard-write; web-share" title="Aurelius's PNL case"></iframe>
```

<p align="center">
  <img src="docs/media/embed-hosts.png" alt="The same live embed framed by another site on a dark ground, a dark ground with ?theme=dark, and a light ground" width="860" /><br />
  <sub>The live embed framed by another origin on three host grounds: dark, dark with <code>?theme=dark</code>, light.</sub>
</p>

- `?theme=dark` or `?theme=light` sets the caption's light to match the host page; without it the visitor's own setting
  holds, and the caption keeps its own ground so it reads on any page. The frame itself stays transparent on a host
  that declares no colour scheme, whatever the visitor's setting; a host that declares `color-scheme: dark` passes
  `?theme=dark`.
- The embed page is the only path any site may frame (`frame-ancestors *` on `/embed/*`, `'none'` everywhere else,
  see [`public/_headers`](public/_headers)).
- Keys are real links (`<a target="_blank">`) laid over the 3D keycaps, so they work with a keyboard and a screen reader
  and never depend on canvas hit-testing.
- The case stops rendering when it is off screen and stops reading the market while its tab is hidden.

<p align="center">
  <img src="docs/media/embed-phone.png" alt="The embedded case on a phone" width="300" />
</p>

## Telegram and Discord

**Telegram.** `npm run telegram:post -- <case id>` posts the case's picture with three buttons: **LIVE** opens the live
case inside Telegram as a Mini App, **BUY** opens the coin on PNL, **SHARE** opens Telegram's share sheet. It needs your
own bot (`TELEGRAM_BOT_TOKEN`) and a chat (`TELEGRAM_CHAT_ID`). Telegram allows a Mini App button only in a private chat
with the bot; in groups and channels LIVE is a link to the case page.

**Discord.** A case's page carries a Discord component embed: the case's picture, then its keys as link buttons (Buy,
Sell or Long, Short, Open the case, Follow, Copy trader, Player Pass). Every client also gets the Open Graph picture.

## Run it

Needs Node 22.23.4 or newer (Astro 7's floor; Node 24 recommended).

```sh
npm install
cp .env.example .env          # then put your CoinGecko key in it
npm run dev                   # http://127.0.0.1:4321
```

| Script | What it does |
| --- | --- |
| `npm run dev` | The site with the `/api/market/*` door, live against CoinGecko |
| `npm run cases` | Rebuilds `src/case/trades.json` from `data/cases.seed.json` and CoinGecko candles |
| `npm run stills` | Renders each case's picture (link previews, the front page); `-- --front` renders the straight-on Telegram picture |
| `npm run build` then `npm run preview` | The production build on a local Cloudflare Worker |
| `npm test` | The CoinGecko client's tests, offline: Demo pool path, Pro fallback, holders now and at the trade and what the page says about them, rate limits, redirects refused, mint checks |
| `npm run check` | Type check |

Deploying to your own Cloudflare account:

```sh
SITE_URL=https://cases.example.com npm run build   # the address share links, embed code and previews point at
npx wrangler secret put COINGECKO_API_KEY          # the key lives only in the Worker
npx wrangler deploy
```

Without `SITE_URL` a build points at the dev server, which is right for `npm run dev` and wrong for a deploy.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    C[3D case<br/>three.js] -->|every 10 s while visible| D
    K[six keys<br/>real links] --> P[pnl.meme<br/>trade, follow, copy]
  end
  subgraph Worker[Cloudflare Worker]
    D["/api/market/token|ohlcv|holders/{mint}"] --> E[(edge cache<br/>10 s / 60 s / 5 min)]
    S[static site<br/>Astro]
  end
  E -->|x-cg-pro-api-key| G[CoinGecko<br/>on-chain API]
  B[scripts/build-cases.ts] -->|5-min candles| G
  B --> T[trades.json] --> S
```

| Folder | |
| --- | --- |
| [`src/case/`](src/case) | The case: painter, keyed 3D case, keys, live followers (CoinGecko, Hyperliquid) |
| [`src/market/`](src/market) | The CoinGecko client and the `/api/market/*` route |
| [`src/pages/`](src/pages) | Front page, case page, embed page |
| [`worker/`](worker) | Cloudflare Worker: assets plus the cached market door |
| [`scripts/`](scripts) | Case builder, still renderer, Telegram post |

## What is open and what is not

This repository is the presentation layer: how a trade becomes a live, shareable, embeddable object. It is complete and
runs on its own with a CoinGecko key.

PNL's trade sources, its trader rankings and scores, its wallet and copy-trading engine and its internal APIs are not
part of it. The five cases ship as a seed file with the figures a case shows and nothing about how they were found.

## Team

Built by [@itsmiroko](https://x.com/itsmiroko), PNL's founder.

## License

Code: [MIT](LICENSE). The PNL name, logo, the case frame artwork, the traders' pictures and the coin images are not
covered by the license and stay with their owners.

Market data [powered by CoinGecko](https://www.coingecko.com/en/api).
