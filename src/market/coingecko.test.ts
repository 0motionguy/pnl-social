// Offline tests of the CoinGecko client: no key, no network. Each test hands the client a fake fetch that answers like
// CoinGecko's documented responses and records which paths and headers were asked for.
//
//   npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { CoinGeckoError, isMint, ohlcv, token, topPool, type CoinGeckoConfig } from "./coingecko.ts";

const MINT = "9Pq7aLAbhDG2tTnS22cm6kuysZVcZpLFE368HWuypump";
const POOL = "7XawhbbxtsRcQA8KTkHT9f9nc6d69UwqCDh6U5EEbEmX";
const KEY = "CG-fake-key-for-tests";

type Answer = { status?: number; body?: unknown };
function fakeFetch(route: (url: URL) => Answer) {
  const asked: { url: URL; headers: Record<string, string> }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    asked.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const a = route(url);
    return new Response(JSON.stringify(a.body ?? {}), { status: a.status ?? 200 });
  }) as typeof fetch;
  return { f, asked };
}

const BARS = { data: { attributes: { ohlcv_list: [[1765180800, 2, 3, 1, 2.5, 100], [1765177200, 1, 2, 0.5, 1.5, "50"], ["bad"]] } } };
const POOLS = { data: { relationships: { top_pools: { data: [{ id: `solana_${POOL}` }] } } } };

test("isMint accepts base58 addresses and refuses anything else", () => {
  assert.equal(isMint(MINT), true);
  assert.equal(isMint("0OIl" + MINT.slice(4)), false);
  assert.equal(isMint("../../etc/passwd"), false);
  assert.equal(isMint(""), false);
});

test("a Demo key reads candles from the token's top pool, priced as the token, on the Demo host and header", async () => {
  const { f, asked } = fakeFetch((u) => (u.pathname.includes("/pools/") ? { body: BARS } : { body: POOLS }));
  const bars = await ohlcv({ key: KEY, plan: "demo", fetch: f }, MINT, { timeframe: "hour", aggregate: 1, limit: 10 });
  assert.equal(asked.length, 2);
  assert.ok(asked.every((a) => a.url.host === "api.coingecko.com" && a.headers["x-cg-demo-api-key"] === KEY));
  assert.ok(!asked.some((a) => a.url.pathname.endsWith(`/tokens/${MINT}/ohlcv/hour`)), "never asks for token OHLCV");
  const poolCall = asked[1]!.url;
  assert.equal(poolCall.pathname, `/api/v3/onchain/networks/solana/pools/${POOL}/ohlcv/hour`);
  assert.equal(poolCall.searchParams.get("token"), MINT);
  // oldest first, seconds turned into ms, the malformed row dropped, string figures read as numbers
  assert.deepEqual(bars, [[1765177200000, 1, 2, 0.5, 1.5, 50], [1765180800000, 2, 3, 1, 2.5, 100]]);
});

test("a Pro key reads the token's own candles, and falls back to the pool when the plan refuses them", async () => {
  const direct = fakeFetch(() => ({ body: BARS }));
  await ohlcv({ key: KEY, plan: "pro", fetch: direct.f }, MINT, { timeframe: "minute", aggregate: 5, limit: 288 });
  assert.equal(direct.asked.length, 1);
  assert.equal(direct.asked[0]!.url.host, "pro-api.coingecko.com");
  assert.equal(direct.asked[0]!.url.pathname, `/api/v3/onchain/networks/solana/tokens/${MINT}/ohlcv/minute`);

  const refused = fakeFetch((u) =>
    u.pathname.endsWith("/ohlcv/minute") && u.pathname.includes("/tokens/") ? { status: 403 } : u.pathname.includes("/pools/") ? { body: BARS } : { body: POOLS });
  const bars = await ohlcv({ key: KEY, plan: "pro", fetch: refused.f }, MINT, { timeframe: "minute", aggregate: 5, limit: 288 });
  assert.equal(refused.asked.length, 3);
  assert.equal(bars.length, 2);
});

test("a redirect is never followed, in a form Cloudflare Workers accept: the 3xx is refused as an error", async () => {
  const seen: RequestInit[] = [];
  const f = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    seen.push(init ?? {});
    return new Response(null, { status: 302, headers: { location: "https://elsewhere.example/" } });
  }) as typeof fetch;
  // Workers throw on redirect: "error"; "manual" hands the 3xx back unfollowed
  await assert.rejects(token({ key: KEY, plan: "pro", fetch: f }, MINT), (e: unknown) => e instanceof CoinGeckoError && e.status === 302);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.redirect, "manual");
});

test("a rate limit is not hidden by the fallback, and errors never carry the key", async () => {
  const { f } = fakeFetch(() => ({ status: 429 }));
  await assert.rejects(ohlcv({ key: KEY, plan: "pro", fetch: f }, MINT, { timeframe: "hour", aggregate: 1, limit: 5 }), (e: unknown) => {
    if (!(e instanceof CoinGeckoError)) return false;
    assert.equal(e.status, 429);
    assert.ok(!e.message.includes(KEY));
    return true;
  });
});

test("token() takes the market cap, else the FDV, and refuses a token with no price", async () => {
  const cfg = (body: unknown): CoinGeckoConfig => ({ key: KEY, plan: "pro", fetch: fakeFetch(() => ({ body })).f });
  const withCap = await token(cfg({ data: { attributes: { symbol: "JOB", name: "DogWifJob", price_usd: "0.0038", market_cap_usd: "3700000", volume_usd: { h24: "1000" } } } }), MINT);
  assert.equal(withCap.capUsd, 3_700_000);
  assert.equal(withCap.capIsFdv, false);
  const fdvOnly = await token(cfg({ data: { attributes: { price_usd: "1", market_cap_usd: null, fdv_usd: "900", image_url: "http://insecure.example/x.png" } } }), MINT);
  assert.equal(fdvOnly.capUsd, 900);
  assert.equal(fdvOnly.capIsFdv, true);
  assert.equal(fdvOnly.imageUrl, null, "only https pictures are passed on");
  await assert.rejects(token(cfg({ data: { attributes: { price_usd: null } } }), MINT), /no price/);
});

test("a token with no listed pool is reported, not guessed", async () => {
  const { f } = fakeFetch(() => ({ body: { data: { relationships: { top_pools: { data: [] } } } } }));
  await assert.rejects(topPool({ key: KEY, plan: "demo", fetch: f }, MINT), /no pool/);
});
