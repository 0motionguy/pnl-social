// PNL Social: a static Astro site. The one live read the browser makes to this site is the market door
// (/api/market/*, src/market/route.ts): the Cloudflare Worker serves it in production (worker/index.ts); locally the dev
// server serves the same code through this middleware, with the key from the environment.
import { defineConfig } from "astro/config";
import { loadEnv } from "vite";

// .env is not put in process.env by Astro: read it here, with a variable set in the shell taking precedence
const fileEnv = loadEnv(process.env.NODE_ENV === "production" ? "production" : "development", process.cwd(), "");
const env = (name) => process.env[name]?.trim() || fileEnv[name]?.trim() || "";

/** @returns {import("vite").Plugin} */
const marketDoor = () => ({
  name: "pnl-market-door",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/market/")) return next();
      const { marketRoute } = await server.ssrLoadModule("/src/market/route.ts");
      const key = env("COINGECKO_API_KEY");
      const cfg = key ? { key, plan: env("COINGECKO_PLAN") === "demo" ? "demo" : "pro" } : null;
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
  site: (env("SITE_URL") || "http://127.0.0.1:4321").replace(/\/$/, ""),
  output: "static",
  // the address the README gives; "localhost" alone can resolve to IPv6 only, where 127.0.0.1 is refused
  server: { host: "127.0.0.1", port: 4321 },
  devToolbar: { enabled: false },
  vite: { build: { target: "es2022" }, plugins: [marketDoor()] },
});
