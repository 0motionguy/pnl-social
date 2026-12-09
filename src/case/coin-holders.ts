// THE COIN SINCE THE TRADE: beside a Solana coin case, who holds the coin now against when the trader bought, as
// CoinGecko counts it (src/market/coingecko.ts holders()): the holder count now and nearest the trade, the share the ten
// largest holders hold, GeckoTerminal's score, and whether anyone can still mint or freeze. Read once when the page
// opens; a failed read (no key, a Demo key's refusal, offline) leaves the block hidden, never a row of dashes.
import type { HolderRead } from "../market/coingecko";
import { day } from "../showcase/cases";

const n = (v: number) => v.toLocaleString("en-US");
/** the chart's point counts as "at the trade" when it is within half a day of it */
const NEAR_MS = 12 * 3_600_000;

export async function showHolders(root: HTMLElement): Promise<void> {
  const mint = root.dataset.mint ?? "", since = Number(root.dataset.since);
  if (!mint || !Number.isFinite(since)) return;
  let r: HolderRead;
  try {
    const res = await fetch(`/api/market/holders/${encodeURIComponent(mint)}?since=${since}`);
    if (!res.ok) return;
    r = (await res.json()) as HolderRead;
  } catch { return; }
  if (r.holders === null && r.top10Pct === null && r.score === null) return;
  const set = (key: string, text: string, tone?: "up" | "down") => {
    const el = root.querySelector<HTMLElement>(`[data-f="${key}"]`);
    if (!el) return;
    el.textContent = text;
    if (tone) el.dataset.tone = tone; else delete el.dataset.tone;
  };
  set("holders", r.holders === null ? "—" : n(r.holders));
  if (r.holders !== null && r.then) {
    const d = r.holders - r.then.count, when = Math.abs(r.then.at - since) <= NEAR_MS ? "since the trade" : `since ${day(new Date(r.then.at).toISOString())}`;
    set("holdersThen", `${d >= 0 ? "+" : "−"}${n(Math.abs(d))} ${when}`, d > 0 ? "up" : d < 0 ? "down" : undefined);
  } else set("holdersThen", "now");
  set("top10", r.top10Pct === null ? "—" : `${r.top10Pct.toFixed(1)}%`, r.top10Pct !== null && r.top10Pct > 50 ? "down" : undefined);
  set("score", r.score === null ? "—" : r.score.toFixed(1));
  const m = r.mintAuthority, z = r.freezeAuthority;
  set("auth",
    m === "renounced" && z === "renounced" ? "Mint and freeze are renounced: no new supply, no frozen wallets."
      : m === "held" && z === "held" ? "Someone can still mint more and freeze wallets."
        : m === "held" ? "Someone can still mint more of it."
          : z === "held" ? "Someone can still freeze wallets."
            : "",
    m === "held" || z === "held" ? "down" : undefined);
  root.hidden = false;
}
