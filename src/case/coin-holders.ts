// THE COIN SINCE THE TRADE: beside a Solana coin case, who holds the coin now against when the trader bought, as
// CoinGecko counts it (src/market/coingecko.ts holders()): the holder count now and nearest the buy, the share the ten
// largest holders hold, GeckoTerminal's score, and whether anyone can still mint or freeze. The words come from
// src/market/holder-words.ts. Read once when the page opens; a failed read (no key, offline) leaves the block hidden,
// never a row of dashes.
import type { HolderRead } from "../market/coingecko";
import { holderWords, type Tone } from "../market/holder-words";

export async function showHolders(root: HTMLElement): Promise<void> {
  const mint = root.dataset.mint ?? "", since = Number(root.dataset.since);
  if (!mint || !Number.isFinite(since)) return;
  let r: HolderRead;
  try {
    const res = await fetch(`/api/market/holders/${encodeURIComponent(mint)}?since=${since}`);
    if (!res.ok) return;
    r = (await res.json()) as HolderRead;
  } catch { return; }
  const w = holderWords(r, since);
  if (!w) return;
  const set = (key: string, text: string, tone: Tone = null) => {
    const el = root.querySelector<HTMLElement>(`[data-f="${key}"]`);
    if (!el) return;
    el.textContent = text;
    if (tone) el.dataset.tone = tone; else delete el.dataset.tone;
  };
  set("holders", w.holders);
  set("holdersThen", w.change, w.changeTone);
  set("top10", w.top10, w.top10Tone);
  set("score", w.score);
  set("auth", w.authority, w.authorityTone);
  root.hidden = false;
}
