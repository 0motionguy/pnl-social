// The site's market door: /api/market/token/<mint>, /api/market/ohlcv/<mint> and /api/market/holders/<mint>?since=<ms>. The browser asks here; this asks
// CoinGecko with the key it holds (src/market/coingecko.ts). Served by the Worker in production (worker/index.ts) and by
// the dev server's middleware locally (astro.config.mjs), so both run the same code.
//
// Each answer carries CoinGecko's own freshness: token data changes every 10 s on CoinGecko's side, so a response is
// cached 10 s; candles 60 s. Asking more often only spends credits on the same answer.
import { CoinGeckoError, holders, isMint, ohlcv, token, type CoinGeckoConfig, type Timeframe } from "./coingecko";

const json = (body: unknown, status: number, maxAge: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? `public, max-age=${maxAge}` : "no-store",
      "access-control-allow-origin": "*",
    },
  });

const TF: Record<string, Timeframe> = { minute: "minute", hour: "hour", day: "day" };

export async function marketRoute(url: URL, cfg: CoinGeckoConfig | null): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/market\/(token|ohlcv|holders)\/([^/]+)$/);
  if (!m) return null;
  const [, kind, mint] = m;
  if (!isMint(mint!)) return json({ error: "not a Solana address" }, 400, 0);
  if (!cfg) return json({ error: "no CoinGecko key on this server" }, 503, 0);
  try {
    if (kind === "token") return json(await token(cfg, mint!), 200, 10);
    // holder counts move every half hour or so on CoinGecko's side: five minutes of cache costs nothing a viewer can see
    if (kind === "holders") return json(await holders(cfg, mint!, Number(url.searchParams.get("since")) || 0), 200, 300);
    const tf = TF[url.searchParams.get("timeframe") ?? "minute"] ?? "minute";
    const aggregate = Math.max(1, Math.min(60, Number(url.searchParams.get("aggregate")) || 5));
    const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get("limit")) || 288));
    const before = Number(url.searchParams.get("before")) || undefined;
    return json(await ohlcv(cfg, mint!, { timeframe: tf, aggregate, limit, before }), 200, 60);
  } catch (e) {
    const status = e instanceof CoinGeckoError ? (e.status === 429 ? 429 : e.status === 400 ? 400 : 502) : 502;
    return json({ error: e instanceof CoinGeckoError ? e.message : "market read failed" }, status, 0);
  }
}
