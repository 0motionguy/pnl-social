// Builds src/case/trades.json, the cases the site shows, from data/cases.seed.json.
//
//   COINGECKO_API_KEY=... [COINGECKO_PLAN=pro|demo] node scripts/build-cases.ts
//
// A seed case states the trade as the trader made it: who, which coin, the side, the entry, the size, when it was read.
// For a Solana coin case this script paints the price path from CoinGecko: the coin's own 5-minute candles over the
// day before the read (CoinGecko's token OHLCV, which follows the coin across its most liquid pool), turned into market
// caps with the coin's supply (CoinGecko's market cap over its price), so the chart reads in the same unit as the
// entry. Its last point is the read itself. A perps case keeps the path it was read with (Hyperliquid candles).
import { readFileSync, writeFileSync } from "node:fs";
import { ohlcv, token, type CoinGeckoConfig, type Plan } from "../src/market/coingecko.ts";

type Seed = { id: string; board: string; coin: string; mint?: string; entry: number; now: number; at: string; series: [number, number][]; [k: string]: unknown };

const key = process.env.COINGECKO_API_KEY;
if (!key) { console.error("Set COINGECKO_API_KEY (a CoinGecko Demo or Pro key)."); process.exit(1); }
const cfg: CoinGeckoConfig = { key, plan: (process.env.COINGECKO_PLAN as Plan) === "demo" ? "demo" : "pro" };

const seed = JSON.parse(readFileSync(new URL("../data/cases.seed.json", import.meta.url), "utf8")) as Seed[];
const DAY = 24 * 60 * 60_000, STEP = 5;

for (const c of seed) {
  if (c.board === "perps" || !c.mint) { console.log(`${c.id}: perps, path kept (${c.series.length} points)`); continue; }
  const at = Date.parse(c.at);
  const q = await token(cfg, c.mint);
  const supply = q.capUsd / q.priceUsd;
  const bars = await ohlcv(cfg, c.mint, { timeframe: "minute", aggregate: STEP, before: at, limit: DAY / (STEP * 60_000) });
  const caps = bars.filter((b) => b[0] < at).map((b) => [b[0], b[4] * supply] as [number, number]);
  if (caps.length < 12) { console.log(`${c.id}: CoinGecko has ${caps.length} candles, stored path kept`); continue; }
  // The trade's own figures were read in the trader's venue, whose supply count can differ from CoinGecko's. The path
  // keeps CoinGecko's shape and is set to the trade's scale at the read, and the live case uses the same factor, so the
  // entry, the path and the live mark are one unit.
  const capScale = c.now / caps[caps.length - 1]![1];
  c.series = [...caps.map(([t, v]) => [t, Math.round(v * capScale)] as [number, number]), [at, c.now]];
  c.gecko = { capScale: Number(capScale.toFixed(6)) };
  console.log(`${c.id}: ${c.coin} ${c.series.length} points from CoinGecko, scale ${capScale.toFixed(3)}`);
}

writeFileSync(new URL("../src/case/trades.json", import.meta.url), JSON.stringify(seed));
console.log(`wrote src/case/trades.json (${seed.length} cases)`);
