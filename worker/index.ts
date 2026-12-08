// PNL Social on Cloudflare Workers: the Astro build as static assets, plus the market door (/api/market/*), which asks
// CoinGecko with the key held as a Worker secret. Responses are cached at the edge for as long as CoinGecko's own data
// stays the same (10 s for a token, 60 s for candles), so a thousand viewers of one case cost one CoinGecko call per
// 10 seconds, not a thousand.
//
// Only /embed/* may be framed by other sites (public/_headers sets frame-ancestors * there and 'none' elsewhere).
import { marketRoute } from "../src/market/route";
import type { Plan } from "../src/market/coingecko";

type Env = { ASSETS: Fetcher; COINGECKO_API_KEY?: string; COINGECKO_PLAN?: string };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/market/")) return env.ASSETS.fetch(request);
    if (request.method !== "GET") return new Response("method not allowed", { status: 405 });

    const cache = caches.default;
    const hit = await cache.match(request);
    if (hit) return hit;
    const cfg = env.COINGECKO_API_KEY ? { key: env.COINGECKO_API_KEY, plan: (env.COINGECKO_PLAN === "demo" ? "demo" : "pro") as Plan } : null;
    const res = (await marketRoute(url, cfg)) ?? new Response("not found", { status: 404 });
    if (res.status === 200) ctx.waitUntil(cache.put(request, res.clone()));
    return res;
  },
};
