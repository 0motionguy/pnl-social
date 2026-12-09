// The words "The coin since the trade" shows for a CoinGecko holders read (src/market/coingecko.ts holders()). Pure, so
// the page (src/case/coin-holders.ts) and its test say the same thing.
import type { HolderRead } from "./coingecko.ts";

export type Tone = "up" | "down" | null;
export type HolderWords = {
  holders: string;
  /** the change since the buy (or since the chart's nearest day), or "now" when the chart was not read */
  change: string;
  changeTone: Tone;
  top10: string;
  top10Tone: Tone;
  score: string;
  /** one sentence about the mint and freeze authority; empty when CoinGecko states neither */
  authority: string;
  authorityTone: Tone;
};

/** the chart's point counts as "at the buy" when it is within half a day of it */
export const NEAR_MS = 12 * 3_600_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const n = (v: number) => v.toLocaleString("en-US");

/** Null when the read says nothing worth a block (no holders, no top-10 share, no score). */
export function holderWords(r: HolderRead, since: number): HolderWords | null {
  if (r.holders === null && r.top10Pct === null && r.score === null) return null;
  let change = "now", changeTone: Tone = null;
  if (r.holders !== null && r.then) {
    const d = r.holders - r.then.count;
    const at = new Date(r.then.at);
    const when = Math.abs(r.then.at - since) <= NEAR_MS ? "since the buy" : `since ${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`;
    change = `${d >= 0 ? "+" : "−"}${n(Math.abs(d))} ${when}`;
    changeTone = d > 0 ? "up" : d < 0 ? "down" : null;
  }
  const m = r.mintAuthority, z = r.freezeAuthority;
  const authority =
    m === "renounced" && z === "renounced" ? "Mint and freeze are renounced: no new supply, no frozen wallets."
      : m === "held" && z === "held" ? "Someone can still mint more and freeze wallets."
        : m === "held" ? "Someone can still mint more of it."
          : z === "held" ? "Someone can still freeze wallets."
            : "";
  return {
    holders: r.holders === null ? "—" : n(r.holders),
    change, changeTone,
    top10: r.top10Pct === null ? "—" : `${r.top10Pct.toFixed(1)}%`,
    // over 40 % in ten wallets: on a memecoin they can move the price on their own
    top10Tone: r.top10Pct !== null && r.top10Pct > 40 ? "down" : null,
    score: r.score === null ? "—" : r.score.toFixed(1),
    authority,
    authorityTone: m === "held" || z === "held" ? "down" : null,
  };
}
