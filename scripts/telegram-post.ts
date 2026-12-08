// A case as a Telegram post: the case's picture, straight on, with three buttons under it.
//   npm run stills -- --front           (once: renders public/case/still/front/<id>.png)
//   TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run telegram:post -- <case id>
//
// LIVE opens the case itself inside Telegram as a Mini App, where it follows the market and its keys work. BUY opens the
// coin on PNL. SHARE opens Telegram's own share sheet with the case's link. Telegram allows a Mini App button only in a
// private chat with the bot; in a group or a channel LIVE becomes a plain link to the same page.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import trades from "../src/case/trades.json" with { type: "json" };

const id = process.argv[2];
const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
// the published site (the one SITE_URL built); Telegram opens only https pages, so the default is the live demo
const site = (process.env.SITE_URL?.trim() || "https://cases.pnl.social").replace(/\/$/, "");
if (!id || !token || !chat) {
  console.error("usage: TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run telegram:post -- <case id>");
  process.exit(2);
}
type Case = { id: string; handle: string; coin: string; side: string; pnlUsd: number; mint?: string };
const t = (trades as Case[]).find((x) => x.id === id);
if (!t) { console.error(`no case ${id}; the cases are: ${trades.map((x) => x.id).join(", ")}`); process.exit(2); }

const page = `${site}/case/${t.id}`, live = `${site}/embed/case/${t.id}`;
// the coin's screen on PNL: a Solana coin by its mint, a perps market by its instrument
const coin = t.mint
  ? `https://pnl.meme/t/${encodeURIComponent(t.coin)}?mint=${t.mint}&chain=sol`
  : `https://pnl.meme/market/terminal?kind=perps&instrument=${encodeURIComponent(t.coin)}`;
const pnl = `${t.pnlUsd >= 0 ? "+" : "-"}$${Math.round(Math.abs(t.pnlUsd)).toLocaleString("en-US")}`;
const caption = `<b>${t.handle}</b> · ${t.coin} ${t.side} · <b>${pnl}</b>\nThe case is live: tap LIVE to follow it.`;
const privateChat = !chat.startsWith("-");
const keyboard = {
  inline_keyboard: [
    [privateChat ? { text: "● LIVE", web_app: { url: live } } : { text: "● LIVE", url: page }],
    [
      { text: t.side === "short" || t.side === "sell" ? "▼ TRADE ON PNL" : "▲ BUY ON PNL", url: coin },
      { text: "↗ SHARE", url: `https://t.me/share/url?url=${encodeURIComponent(page)}` },
    ],
  ],
};

const picture = fileURLToPath(new URL(`../public/case/still/front/${t.id}.png`, import.meta.url));
const form = new FormData();
form.set("chat_id", chat);
form.set("caption", caption);
form.set("parse_mode", "HTML");
form.set("reply_markup", JSON.stringify(keyboard));
form.set("photo", new Blob([await readFile(picture)], { type: "image/png" }), `${t.id}.png`);

// the token is part of the address Telegram's Bot API reads; it is never printed
const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: form });
const body = (await r.json()) as { ok: boolean; description?: string; result?: { message_id: number } };
if (!body.ok) { console.error(`Telegram refused the post: ${body.description ?? r.status}`); process.exit(1); }
console.log(`posted ${t.id} as message ${body.result?.message_id}`);
