// The cases this site shows, and where each of a case's six keys leads.
//
// Every key is a plain link to PNL (pnl.meme). A press never acts inside the case: BUY, SELL, LONG and SHORT open the
// coin's screen on PNL with the action named (`do=`), where the viewer signs in and the amount and the confirm are
// theirs; FOLLOW, COPY TRADER and PLAYER PASS open the trader; SHARE hands the case on.
import tradesRaw from "./trades.json";
import type { CaseTrade } from "./contract";
import type { KeyAction } from "./keys";
import { CASES, KIND, result, what } from "../showcase/cases";

/** a Solana coin case carries its mint and the factor that sets CoinGecko's market cap to the trade's scale */
export type ShownTrade = CaseTrade & { mint?: string; chain?: string; gecko?: { capScale: number } };
const trades = tradesRaw as unknown as ShownTrade[];
export const SITE = "https://pnl.meme";
/** where the cases are published: the share link and the embed code point here (astro.config.mjs `site`, from SITE_URL) */
export const HOME = String(import.meta.env.SITE ?? "http://127.0.0.1:4321").replace(/\/$/, "");

/** `coinPage` is the coin's screen on PNL, `traderPage` the trader's; a perps trader with no page there opens their
 *  passport (their public perps account). */
export const SHOWN = [
  { id: "perps-blknoiz06-btc", trader: "perps:0xb2b7e6563c2eba9113979aa04ad1b77313701a8c", coinPage: "/market/terminal?kind=perps&instrument=BTC", traderPage: null },
  { id: "fomo-tvmx-job", trader: "fomo:tvmx", coinPage: "/t/JOB?mint=9Pq7aLAbhDG2tTnS22cm6kuysZVcZpLFE368HWuypump&chain=sol", traderPage: "/live/tvmx" },
  { id: "fomo-midmighty-si", trader: "fomo:midmighty", coinPage: "/t/SI?mint=DEW9dSN6QpWyNthphCpMmAbZP1Q4cEKR9xQXAri98WDP&chain=sol", traderPage: "/live/midmighty" },
  { id: "fomo-niuniu255431-claudia", trader: "fomo:niuniu255431", coinPage: "/t/CLAUDIA?mint=2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM&chain=sol", traderPage: "/live/niuniu255431" },
  { id: "pump-aurelius-stonk", trader: "pump:Aurelius", coinPage: "/t/STONK?mint=6GmAFSYs4gk3FDao5FzzySQpPZaWsa4rUJHacpMpUNgx&chain=sol", traderPage: "/live/Aurelius" },
] as const;
type Shown = (typeof SHOWN)[number];

/** the trader's passport on PNL: the kind, then the id */
export const passport = (trader: string) => { const at = trader.indexOf(":"); return `${SITE}/passport/${trader.slice(0, at)}:${encodeURIComponent(trader.slice(at + 1))}`; };
const asset = (a: KeyAction) => a === "buy" || a === "sell" || a === "long" || a === "short";
const href = (s: Shown, action: KeyAction, from: string) => {
  const page = asset(action) ? `${SITE}${s.coinPage}` : s.traderPage ? `${SITE}${s.traderPage}` : passport(s.trader);
  return `${page}${page.includes("?") ? "&" : "?"}${new URLSearchParams({ from, do: action })}`;
};

export type CaseKey = { action: KeyAction; word: string; mark: string; tone: "up" | "down" | "porcelain" | "livery" };
/** the keys in the case's order: the screen's two, then the chin's two rows */
const keysFor = (t: CaseTrade): CaseKey[] => {
  const spot = t.board !== "perps";
  return [
    { action: spot ? "buy" : "long", word: spot ? "BUY" : "LONG", mark: "up", tone: "up" },
    { action: spot ? "sell" : "short", word: spot ? "SELL" : "SHORT", mark: "down", tone: "down" },
    { action: "player_pass", word: "PLAYER PASS", mark: "pass", tone: "livery" },
    { action: "follow", word: "FOLLOW", mark: "follow", tone: "livery" },
    { action: "copy", word: "COPY TRADER", mark: "copy", tone: "porcelain" },
    { action: "share", word: "SHARE", mark: "share", tone: "livery" },
  ];
};
const said = (a: KeyAction, t: CaseTrade) => {
  const coin = t.board === "perps" ? t.coin : `$${t.coin}`;
  return {
    buy: `Buy ${coin} on PNL`, sell: `Sell ${coin} on PNL`, long: `Long ${coin} on PNL`, short: `Short ${coin} on PNL`,
    player_pass: `${t.handle}'s Player Pass on PNL`, follow: `Follow ${t.handle} on PNL`, copy: `Copy ${t.handle} with PNL Copy Trader`, share: `Share ${t.handle}'s case`,
  }[a];
};

/** Every shown case, ready for a page. `from` names the surface a press came from ("case" on this site, "embed" in
 *  another site's frame, "discord" from a Discord card), so PNL can tell them apart. */
export const caseViews = (from: "case" | "embed" | "discord" = "case") => SHOWN.map((s) => {
  const t = trades.find((x) => x.id === s.id)!;
  const e = CASES.find((c) => c.id === (t.skin ?? "pnl")) ?? CASES[0]!;
  return {
    ...s, t, e, kind: KIND[e.role], what: what(t), res: result(t.pnlUsd),
    share: s.traderPage ? `${SITE}${s.traderPage}` : passport(s.trader),
    keys: keysFor(t).map((k) => ({ ...k, href: href(s, k.action, from), name: said(k.action, t) })),
    label: `${t.handle}, ${what(t)}, ${result(t.pnlUsd)}`,
  };
});
export type CaseView = ReturnType<typeof caseViews>[number];

/** Discord's own buttons under a pasted link (Discord Component Embeds). A page names, in its server-rendered HTML, the
 *  card Discord draws when its link is pasted: one Container of text, a picture and LINK buttons (style 5), at most
 *  3,000 bytes. No bot and no app: whoever pastes the case's link in Discord gets the case's picture with its keys as
 *  Discord buttons, each opening PNL in the browser. The Open Graph tags stay as the fallback. */
export const discordEmbed = (id: string) => {
  const c = caseViews("discord").find((x) => x.id === id)!;
  const page = `${HOME}/case/${c.id}`;
  const k = (a: KeyAction) => c.keys.find((x) => x.action === a)!;
  const coin = c.t.board === "perps" ? c.t.coin : `$${c.t.coin}`;
  const label: Partial<Record<KeyAction, string>> = { buy: `Buy ${coin}`, sell: `Sell ${coin}`, long: `Long ${coin}`, short: `Short ${coin}` };
  const btn = (url: string, l: string) => ({ type: 2, style: 5, url, label: l });
  const json = JSON.stringify({
    component: {
      type: 17,
      accent_color: 0x1e4fb8,
      components: [
        { type: 10, content: `### [${c.t.handle}](${page}) · ${c.what}` },
        { type: 12, items: [{ media: { url: `${HOME}/case/still/${c.id}.png` }, description: c.label }] },
        // two rows of three, so no button wraps alone on a narrow card: the trade keys and the case, then the trader
        { type: 1, components: [...c.keys.slice(0, 2).map((x) => btn(x.href, label[x.action] ?? x.word)), btn(page, "Open the case")] },
        { type: 1, components: [btn(k("follow").href, "Follow"), btn(k("copy").href, "Copy trader"), btn(k("player_pass").href, "Player Pass")] },
      ],
    },
  });
  if (new TextEncoder().encode(json).length > 3000) throw new Error(`discord embed for ${id} is over 3,000 bytes`);
  return json;
};
