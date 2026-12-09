// THE CASES' SKINS: which looks a case can wear and what each is called on the page. This repository carries PNL's own
// look only. Nothing here is a figure: every figure on the page is a field of src/case/trades.json.
import type { CaseTrade, Role, Skin, SkinId } from "../case/contract";

export type Entry = { id: SkinId; role: Role; name: string };

export const CASES: readonly Entry[] = [
  { id: "pnl", role: "agent", name: "PNL" },
];

/** What kind of app wears the case, in the page's words. */
export const KIND: Record<Role, string> = {
  agent: "Our own", wallet: "Wallet", terminal: "Terminal", exchange: "Exchange", launchpad: "Launchpad", chain: "Chain",
};

/** The painter only reads a skin's id; the name it gets is the page's own. */
export const skinOf = (e: Entry): Skin => ({ id: e.id, role: e.role, name: e.name });

/** The trade a case plays: the one recorded for its skin (trades.json `skin`), as the landing's stack pairs them. */
export const tradeOf = <T extends CaseTrade>(e: Entry, trades: readonly T[]): T | undefined => trades.find((t) => t.skin === e.id);

const group = (n: number, dp = 0) => n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });

/** The result as the case itself prints it (src/case/paint.ts profit()): whole dollars from $10,000, never rounded
 * up, with its cents below that. The page sets a true minus sign. */
export function result(pnlUsd: number): string {
  const a = Math.abs(pnlUsd), s = pnlUsd < 0 ? "−" : "+";
  return a >= 10000 ? `${s}$${group(Math.floor(a))}` : `${s}$${group(a, 2)}`;
}

/** What was traded, in a line: "BTC short 10×", "JOB spot buy". */
export function what(t: Pick<CaseTrade, "coin" | "side" | "lev" | "board">): string {
  if (t.board !== "perps") return `${t.coin} spot ${t.side}`;
  return `${t.coin} ${t.side}${t.lev ? ` ${t.lev}×` : ""}`;
}

/** Dollars, short: "$44.2M", "$419K", "$9,187" */
function short(usd: number): string {
  const a = Math.abs(usd);
  if (a >= 1e9) return `$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M`;
  if (a >= 1e5) return `$${Math.round(a / 1e3)}K`;
  // whole dollars the way the case writes its profit (paint.ts profit()): never rounded up, so the two agree to the dollar
  return `$${group(Math.floor(a))}`;
}

/** The figures a case stands at: as the trade was read (trades.json), or live */
export type Standing = { now: number; pnlUsd: number; pnlPct: number };

/**
 * What the case means, in one plain sentence, from the trade's own fields:
 *   "Aurelius bought STONK at a $44.2M market cap. At $60.5M, the $419K buy is up $155K (+37%)."
 *   "blknoiz06 shorted BTC at $60,512 with 10× leverage. At $52,939, the $2.17M position is up $310K (+125%)."
 * `live` swaps in the figures the case is showing now; without it the sentence is the read of `t.at`.
 */
export function meaning(t: Pick<CaseTrade, "handle" | "coin" | "side" | "lev" | "board" | "entry" | "now" | "pnlUsd" | "pnlPct" | "sizeUsd">, live?: Standing): string {
  const s = live ?? { now: t.now, pnlUsd: t.pnlUsd, pnlPct: t.pnlPct };
  const move = `${s.pnlUsd < 0 ? "down" : "up"} ${short(s.pnlUsd)} (${s.pnlPct < 0 ? "−" : "+"}${Math.round(Math.abs(s.pnlPct))}%)`;
  if (t.board === "perps") {
    const px = (n: number) => `$${group(n, n < 100 ? 2 : 0)}`;
    const verb = t.side === "short" ? "shorted" : "went long on";
    return `${t.handle} ${verb} ${t.coin} at ${px(t.entry)}${t.lev ? ` with ${t.lev}× leverage` : ""}. At ${px(s.now)}, the ${short(t.sizeUsd)} position is ${move}.`;
  }
  const verb = t.side === "sell" ? "sold" : "bought";
  return `${t.handle} ${verb} ${t.coin} at a ${short(t.entry)} market cap. At ${short(s.now)}, the ${short(t.sizeUsd)} ${t.side} is ${move}.`;
}

/** The day of a read as the page writes it, in UTC: "3 Dec 2026". */
export function day(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
