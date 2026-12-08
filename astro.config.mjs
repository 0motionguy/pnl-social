// PNL Social: a static Astro site. The one live read the browser makes to this site is the market door
// (/api/market/*, src/market/route.ts): the Cloudflare Worker serves it in production (worker/index.ts); locally the dev
// server serves the same code through this middleware, with the key from the environment.
import { defineConfig } from "astro/config";

/** @returns {import("vite").Plugin} */
const marketDoor = () => ({
  name: "pnl-market-door",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/market/")) return next();
      const { marketRoute } = await server.ssrLoadModule("/src/market/route.ts");
      const key = process.env.COINGECKO_API_KEY;
      const cfg = key ? { key, plan: process.env.COINGECKO_PLAN === "demo" ? "demo" : "pro" } : null;
      const r = await marketRoute(new URL(req.url, "http://localhost"), cfg);
      if (!r) return next();
      res.statusCode = r.status;
      r.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await r.text());
    });
  },
});

export default defineConfig({
  // Where the site is published: share links, the embed code and link previews point here. Set SITE_URL for a build
  // you deploy (SITE_URL=https://cases.example npm run build); without it they point at the dev server.
  site: (process.env.SITE_URL?.trim() || "http://127.0.0.1:4321").replace(/\/$/, ""),
  output: "static",
  devToolbar: { enabled: false },
  vite: { build: { target: "es2022" }, plugins: [marketDoor()] },
});
