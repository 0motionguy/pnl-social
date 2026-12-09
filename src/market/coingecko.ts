// CoinGecko onchain API: the one market source of the live cases.
//
// Runs server-side only (the Cloudflare Worker in production, the dev server's middleware locally): the API key never
// reaches a browser. Three reads, all on CoinGecko's onchain (GeckoTerminal) endpoints for Solana:
//
//   token(mint)        /onchain/networks/solana/tokens/{mint}
//                      price, market cap (FDV when the market cap is not reported), 24h volume, name, symbol, logo
//   ohlcv(mint, ...)   /onchain/networks/solana/tokens/{mint}/ohlcv/{timeframe}
//                      the token's own candles, across its most liquid pool (it follows a pump.fun coin through
//                      graduation), `before_timestamp` for history. On a Demo key (token OHLCV is paid), or when a
//                      plan refuses it: /onchain/networks/solana/pools/{top pool}/ohlcv/{timeframe}?token={mint}
//   holders(mint, t)   /onchain/networks/solana/tokens/{mint}/info and /tokens/{mint}/holders_chart
//                      holders now and at the trade, the top-10 share, GeckoTerminal's score, mint and freeze authority
//
// Every address is checked against Solana's base58 form before it goes into a path. Every answer is parsed field by
// field: a field that is missing or not a number is reported absent, never guessed. Errors never carry the key or an
// upstream body.

export type Plan = "pro" | "demo";
/** `poolBars`: read candles from the token's top pool even on a paid plan (what a Demo key always does) */
export type CoinGeckoConfig = { key: string; plan: Plan; fetch?: typeof fetch; poolBars?: boolean };

export type TokenQuote = {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number;
  /** market cap in USD; CoinGecko's FDV when it reports no market cap (common for fresh memecoins) */
  capUsd: number;
  capIsFdv: boolean;
  volume24hUsd: number | null;
  imageUrl: string | null;
  /** when this answer was read, ms */
  at: number;
};

export type Timeframe = "minute" | "hour" | "day";
/** [time ms, open, high, low, close, volume USD], oldest first */
export type Bar = [number, number, number, number, number, number];

const BASE: Record<Plan, string> = { pro: "https://pro-api.coingecko.com/api/v3", demo: "https://api.coingecko.com/api/v3" };
const HEADER: Record<Plan, string> = { pro: "x-cg-pro-api-key", demo: "x-cg-demo-api-key" };
const TIMEOUT_MS = 10_000;

/** A Solana address: base58, 32 to 44 characters. */
export const isMint = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);

export class CoinGeckoError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function get(cfg: CoinGeckoConfig, path: string): Promise<unknown> {
  const res = await (cfg.fetch ?? fetch)(`${BASE[cfg.plan]}${path}`, {
    headers: { [HEADER[cfg.plan]]: cfg.key, accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // "manual", not "error": Cloudflare Workers refuse "error" outright. A 3xx is never followed; it is refused below
    // with every other non-2xx status.
    redirect: "manual",
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw new CoinGeckoError(res.status, res.status === 429 ? "CoinGecko rate limit" : `CoinGecko answered ${res.status}`);
  }
  return res.json();
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

export async function token(cfg: CoinGeckoConfig, mint: string): Promise<TokenQuote> {
  if (!isMint(mint)) throw new CoinGeckoError(400, "not a Solana address");
  const body = (await get(cfg, `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`)) as {
    data?: { attributes?: Record<string, unknown> };
  };
  const a = body.data?.attributes ?? {};
  const price = num(a.price_usd), cap = num(a.market_cap_usd), fdv = num(a.fdv_usd);
  const vol = (a.volume_usd as Record<string, unknown> | undefined)?.h24;
  if (price === null || (cap === null && fdv === null)) throw new CoinGeckoError(502, "CoinGecko has no price for this token yet");
  return {
    mint,
    symbol: String(a.symbol ?? ""),
    name: String(a.name ?? ""),
    priceUsd: price,
    capUsd: (cap ?? fdv)!,
    capIsFdv: cap === null,
    volume24hUsd: num(vol),
    imageUrl: typeof a.image_url === "string" && a.image_url.startsWith("https://") ? a.image_url : null,
    at: Date.now(),
  };
}

/** The address of the token's most liquid Solana pool, the one CoinGecko lists first. */
export async function topPool(cfg: CoinGeckoConfig, mint: string): Promise<string> {
  const body = (await get(cfg, `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`)) as {
    data?: { relationships?: { top_pools?: { data?: { id?: string }[] } } };
  };
  const id = body.data?.relationships?.top_pools?.data?.[0]?.id ?? "";
  const address = id.startsWith("solana_") ? id.slice("solana_".length) : "";
  if (!isMint(address)) throw new CoinGeckoError(404, "CoinGecko lists no pool for this token");
  return address;
}

/** Who holds the coin now, and how many held it at a given time: CoinGecko's token info and holders chart */
export type HolderRead = {
  mint: string;
  holders: number | null;
  /** share of the supply the ten largest holders hold, percent */
  top10Pct: number | null;
  /** GeckoTerminal's 0-100 score of the token */
  score: number | null;
  /** "renounced", "held", or null when CoinGecko does not state it */
  mintAuthority: "renounced" | "held" | null;
  freezeAuthority: "renounced" | "held" | null;
  /** the holder count nearest the asked time, and when it was counted (ms); null when the chart is not served */
  then: { count: number; at: number } | null;
  at: number;
};

const percent = (v: unknown) => { const n = num(v); return n !== null && n >= 0 && n <= 100 ? n : null; };
const whole = (v: unknown) => { const n = num(v); return n !== null && Number.isSafeInteger(n) && n >= 0 ? n : null; };
const authority = (v: unknown): HolderRead["mintAuthority"] => {
  const s = typeof v === "string" ? v.trim() : "";
  return s.toLowerCase() === "no" ? "renounced" : s.toLowerCase() === "yes" || isMint(s) ? "held" : null;
};

/**
 * holders(mint, since): /onchain/networks/solana/tokens/{mint}/info for the holders, the top-10 share, the score and the
 * authorities, and /tokens/{mint}/holders_chart for the count nearest `since` (7 days of points, or 30 when `since` is
 * older). The chart is a paid read: on a Demo key, or when it fails, `then` is null and the rest still answers.
 */
export async function holders(cfg: CoinGeckoConfig, mint: string, since: number, now = Date.now()): Promise<HolderRead> {
  if (!isMint(mint)) throw new CoinGeckoError(400, "not a Solana address");
  const path = `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`;
  const body = (await get(cfg, `${path}/info`)) as { data?: { attributes?: Record<string, unknown> } };
  const a = body.data?.attributes ?? {};
  if (a.address !== mint) throw new CoinGeckoError(502, "CoinGecko answered for another token");
  const h = (a.holders ?? {}) as { count?: unknown; distribution_percentage?: { top_10?: unknown } };
  let then: HolderRead["then"] = null;
  if (Number.isFinite(since) && since > 0 && since < now) {
    try {
      const days = now - since > 6.5 * 86_400_000 ? 30 : 7;
      const chart = (await get(cfg, `${path}/holders_chart?days=${days}`)) as { data?: { attributes?: { token_holders_list?: unknown[] } } };
      for (const row of chart.data?.attributes?.token_holders_list ?? []) {
        if (!Array.isArray(row)) continue;
        const t = typeof row[0] === "string" ? Date.parse(row[0]) : NaN, n = whole(row[1]);
        if (!Number.isFinite(t) || n === null) continue;
        if (then === null || Math.abs(t - since) < Math.abs(then.at - since)) then = { count: n, at: t };
      }
    } catch { /* a Demo key, or the chart did not answer: the count at the trade stays unknown */ }
  }
  return {
    mint,
    holders: whole(h.count),
    top10Pct: percent(h.distribution_percentage?.top_10),
    score: percent(a.gt_score),
    mintAuthority: authority(a.mint_authority),
    freezeAuthority: authority(a.freeze_authority),
    then,
    at: now,
  };
}

export async function ohlcv(
  cfg: CoinGeckoConfig,
  mint: string,
  o: { timeframe: Timeframe; aggregate: number; before?: number | undefined; limit: number },
): Promise<Bar[]> {
  if (!isMint(mint)) throw new CoinGeckoError(400, "not a Solana address");
  const q = new URLSearchParams({ aggregate: String(o.aggregate), limit: String(Math.min(1000, Math.max(1, o.limit))), currency: "usd" });
  if (o.before) q.set("before_timestamp", String(Math.floor(o.before / 1000)));
  // A token's own OHLCV is a paid endpoint. A Demo key, or a paid plan that refuses it, reads the same bars from the
  // token's most liquid pool, priced as the token (token=<mint>) whichever side of the pair it is on.
  type Ohlcv = { data?: { attributes?: { ohlcv_list?: unknown[] } } };
  const fromPool = async (): Promise<Ohlcv> => {
    const pool = await topPool(cfg, mint);
    q.set("token", mint);
    return (await get(cfg, `/onchain/networks/solana/pools/${encodeURIComponent(pool)}/ohlcv/${o.timeframe}?${q}`)) as Ohlcv;
  };
  let body: Ohlcv;
  if (cfg.plan === "demo" || cfg.poolBars) body = await fromPool();
  else {
    try { body = (await get(cfg, `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/ohlcv/${o.timeframe}?${q}`)) as Ohlcv; }
    catch (e) { if (e instanceof CoinGeckoError && (e.status === 401 || e.status === 403)) body = await fromPool(); else throw e; }
  }
  const rows = body.data?.attributes?.ohlcv_list ?? [];
  const bars: Bar[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 6) continue;
    const v = r.slice(0, 6).map(num);
    if (v.some((x) => x === null)) continue;
    const [t, op, hi, lo, cl, vo] = v as number[];
    bars.push([t! * 1000, op!, hi!, lo!, cl!, vo!]);
  }
  return bars.sort((x, y) => x[0] - y[0]);
}
