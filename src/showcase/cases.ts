// THE SHOWCASE'S CASES: which skins the gallery shows, in what order, and what each is called on the page.
// The order is the landing's own ride: dark and bright bodies alternate, so neighbours on the
// wall never read as one block. Based bid rides as Marble only; no CoinMarketCap, no Bitget.
// Two skins are shown under a neutral name (their body's colour), never under a venue's name: the page's words stay
// inside what PNL sells. Nothing here is a figure: every figure on the page is a field of src/case/trades.json.
import type { CaseTrade, Role, Skin, SkinId } from "../case/contract";

export type Entry = { id: SkinId; role: Role; name: string };

export const CASES: readonly Entry[] = [
  { id: "pnl", role: "agent", name: "PNL" },
  { id: "phantom", role: "wallet", name: "Phantom" },
  { id: "okx", role: "exchange", name: "OKX" },
  { id: "metamask", role: "wallet", name: "MetaMask" },
  { id: "hyperliquid", role: "exchange", name: "Hyperliquid" },
  { id: "gmgn", role: "terminal", name: "Lime" },
  { id: "axiom", role: "terminal", name: "Indigo" },
  { id: "legend", role: "terminal", name: "Legend" },
  { id: "trust", role: "wallet", name: "Trust Wallet" },
  { id: "bbmarble", role: "launchpad", name: "based bid, Marble" },
  { id: "smartx", role: "terminal", name: "SmartX" },
  { id: "monad", role: "chain", name: "Monad" },
  { id: "aster", role: "exchange", name: "Aster" },
  { id: "gate", role: "exchange", name: "Gate" },
  { id: "pumpfun", role: "launchpad", name: "pump.fun" },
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

/** The day of a read as the page writes it, in UTC: "3 Dec 2026". */
export function day(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
