// A SOLANA COIN CASE, LIVE: while the case is on screen it is marked to the coin's market as CoinGecko reports it.
//
// A spot case states its entry and its now as market caps (what a memecoin trader reads), so the trade's return is the
// cap's return: now / entry - 1. The site's market door (src/market/route.ts) answers the coin's quote from CoinGecko's
// onchain API; it changes every 10 s on CoinGecko's side, so the case asks every 10 s while the page is visible and
// stops asking when it is hidden. A failed read leaves the case as it last stood.
// The case's own path ends at the trade; on the first reading the coin's hourly candles since then join it, so the line
// runs on from the trade to the live point.
import type { LiveNow } from "./keyed";
import type { Bar, TokenQuote } from "../market/coingecko";

const EVERY_MS = 10_000;

/** `capScale` sets CoinGecko's market cap to the trade's own scale (scripts/build-cases.ts): the trade's figures were
 *  read in the trader's venue, whose supply count can differ from CoinGecko's */
export type CoinFollow = { mint: string; entryCap: number; sizeUsd: number; capScale: number; since: number };

export function followCoin(f: CoinFollow, show: (n: LiveNow) => void): () => void {
  const ctl = new AbortController();
  let timer = 0, joined = false;
  /** the hourly closes after the trade, as caps on the trade's scale */
  const since = async (supply: number): Promise<[number, number][]> => {
    try {
      const r = await fetch(`/api/market/ohlcv/${encodeURIComponent(f.mint)}?timeframe=hour&aggregate=1&limit=1000`, { signal: ctl.signal });
      if (!r.ok) return [];
      const bars = (await r.json()) as Bar[];
      return bars.filter((b) => b[0] > f.since && b[4] > 0).map((b) => [b[0], b[4] * supply * f.capScale]);
    } catch { return []; }
  };
  const read = async () => {
    if (document.hidden) return;
    try {
      const r = await fetch(`/api/market/token/${encodeURIComponent(f.mint)}`, { signal: ctl.signal });
      if (!r.ok) return;
      const q = (await r.json()) as TokenQuote;
      if (!(q.capUsd > 0) || !(f.entryCap > 0)) return;
      const now = q.capUsd * f.capScale, ret = now / f.entryCap - 1;
      const path = joined || !(q.priceUsd > 0) ? undefined : await since(q.capUsd / q.priceUsd);
      if (path?.length) joined = true;
      show({ now, pnlUsd: f.sizeUsd * ret, pnlPct: ret * 100, sizeUsd: f.sizeUsd, at: q.at, ...(path?.length ? { path } : {}) });
    } catch { /* aborted or offline: the case keeps its last figures */ }
  };
  void read();
  timer = window.setInterval(read, EVERY_MS);
  const wake = () => { if (!document.hidden) void read(); };
  document.addEventListener("visibilitychange", wake);
  return () => { ctl.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", wake); };
}
