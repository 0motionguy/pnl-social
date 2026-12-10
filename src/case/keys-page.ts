// A case page in the browser: each interactive case is PNL's 3D case grown at its foot, with six real keys
// (src/case/keyed.ts). The links are in the page from the start; the object lays each one over its key. Without WebGL,
// or while a lost context is away, the case is drawn flat with its six keys (`createFlat`) and the links are laid over
// the flat keys, so a link never stands over nothing.
//   ?still=1 (or reduced motion): the finished case, no motion   ?front=1: square to the viewer   ?hold=<n>: key n held
//   down   ?flat=1 (dev): the flat case   ?replay=1: replay only, never live
import tradesRaw from "./trades.json";
import type { CaseTrade, Skin } from "./contract";
import { CASE } from "./contract";
import { HIT, WELL_BAND, createKeyedCase, legendSize, liveryGround, paintLegend, tabPath, type KeyedCase, type KeyedCaseOptions, type KeyedKey, type KeyMark, type LiveNow } from "./keyed";
import { CUT, grown } from "./keyed-geometry";
import { KH, createKeysCase, heightFor, keyBoxes, type KeyAction } from "./keys";
import { SHOWN, type ShownTrade } from "./keys-cases";
import { followPerps } from "./live-feed";
import { followCoin } from "./live-coin";
import { createPainter } from "./paint";
import { CASES, day, meaning, skinOf } from "../showcase/cases";

/** a trade's case wears its own skin (trades.json `skin`), named as the showcase names it; its frame is that skin's case
 * grown for the keys (public/case/frames/<skin>-keys.webp) */
const skinFor = (t: CaseTrade): Skin => {
  const e = CASES.find((c) => c.id === (t.skin ?? "pnl")) ?? CASES[0]!;
  return skinOf(e);
};
// "@" is written %40 in production: pnl.social's asset host answers a raw "@" with a redirect; the dev server does not
// decode %40, so there it is written as it is. A missing @2x falls back to the 1x frame.
const frameFor = (s: Skin) => `/case/frames/${s.id}-keys.webp`;
const frameFor2x = (s: Skin) => `/case/frames/${s.id}-keys${import.meta.env.DEV ? "@" : "%40"}2x.webp`;
const root = document.querySelector<HTMLElement>("[data-kc-root]");
const params = new URLSearchParams(location.search);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("still");
const hold = params.has("hold") ? Number(params.get("hold")) : undefined;
/** dev only: the flat case where WebGL would draw, for the probes */
const forceFlat = import.meta.env.DEV && params.get("flat") === "1";
const themeNow = (): "light" | "dark" => {
  const t = document.documentElement.dataset.theme;
  return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
};
const picture = (src: string) => new Promise<HTMLImageElement>((done, fail) => {
  const i = new Image(); i.decoding = "async"; i.onload = () => done(i); i.onerror = () => fail(new Error(`no ${src}`)); i.src = src;
});

/** The case fitted into a stage as the 3D view fits it at rest: 90 % of the width and 92 % of the height (97 % and 95 % on
 * a phone), centred. */
function fitCase(W: number, H: number) {
  const narrow = W < 520, aspect = CASE.w / KH;
  let cw = W * (narrow ? 0.97 : 0.9), chh = cw / aspect;
  const maxH = H * (narrow ? 0.95 : 0.92);
  if (chh > maxH) { chh = maxH; cw = chh * aspect; }
  return { cw, chh, x0: (W - cw) / 2, y0: (H - chh) / 2 };
}

type Flat = { relabel(action: KeyAction, word: string | null, mark?: KeyMark): void; destroy(): void };
/** The rows' order in keyBoxes (keys.ts): the screen's two, then the chin's two rows. */
const ROW_OF = ["screen", "screen", "chin1", "chin1", "chin2", "chin2"] as const;

/** THE FLAT CASE: the showcase's case as its gallery draws it (keys.ts createKeysCase: the painter's four layers in the
 * well, the grown frame), with the six keys drawn on it as the 3D case shows them at rest: each in its opening, standing
 * on its own dark side wall with a soft shadow under it, its face and legend painted exactly as the 3D key's
 * (keyed.ts paintLegend, the same one size), lit from above. Fitted into the stage as the 3D view fits the case, and the
 * links laid over the keys on the same press bands (keyed.ts HIT). */
function createFlat(stage: HTMLElement, o: Pick<KeyedCaseOptions, "painter" | "skin" | "trade" | "frame" | "badge" | "keys" | "link">): Flat {
  const cv = document.createElement("canvas");
  cv.className = "kc-cv kc-flat"; cv.setAttribute("aria-hidden", "true");
  stage.querySelector("canvas.kc-cv")?.after(cv);
  const kc = createKeysCase(o.painter, o.skin, o.trade, o.frame, o.link), boxes = keyBoxes(o.trade.board);
  const size = legendSize(o.keys, o.badge, boxes.map((b) => b.w));
  const faces = o.keys.map(() => document.createElement("canvas"));
  const words: { word: string; mark: KeyMark }[] = o.keys.map((k) => ({ word: k.word, mark: k.mark }));
  const paintFace = (i: number) => {
    const k = o.keys[i]!, b = boxes[i]!;
    paintLegend(faces[i]!, b.w, b.h, { ...k, ...words[i]! }, size, o.badge, k.tone === "livery" ? liveryGround(o.frame) : null);
  };
  o.keys.forEach((_, i) => paintFace(i));
  const body = document.createElement("canvas");
  const lay = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const { cw, chh, x0, y0 } = fitCase(W, H);
    // the case at the device's own size, the showcase's still, then the keys on it
    const bw = Math.min(2 * CASE.w, Math.round(cw * dpr));
    body.width = bw; body.height = heightFor(bw);
    kc.paint(body, kc.duration);
    const c = body.getContext("2d")!, k = bw / CASE.w, ky = body.height / KH;
    boxes.forEach((b, i) => {
      const chin = i >= 2, cx = (b.x + b.w / 2) * k, cy = (b.y + b.h / 2) * ky, w = b.w * k, h = b.h * ky, r = 16 * k;
      c.save();
      if (chin) {
        // the opening: the lacquer round the key a third darker (keyed.ts WELL_BAND), as the 3D print has it
        const g = grown(b.w, b.h, WELL_BAND);
        tabPath(c, cx, cy, g.w * k, g.h * ky, r + WELL_BAND * k); c.fillStyle = "rgba(0,0,0,.32)"; c.fill();
      }
      // the key's side wall under its face, and its soft shadow on the lacquer
      const wall = (chin ? 9 : 7) * k;
      c.shadowColor = "rgba(0,0,0,.42)"; c.shadowBlur = 12 * k; c.shadowOffsetY = 6 * k;
      tabPath(c, cx, cy + wall, w, h, r); c.fillStyle = "#07080c"; c.fill();
      c.shadowColor = "transparent";
      tabPath(c, cx, cy + wall, w, h, r); c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
      // the face, and the light from above on it: a lighter top, a hairline on its upper edge
      tabPath(c, cx, cy, w, h, r); c.clip();
      c.drawImage(faces[i]!, cx - w / 2, cy - h / 2, w, h);
      const lit = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
      lit.addColorStop(0, "rgba(255,255,255,.16)"); lit.addColorStop(0.3, "rgba(255,255,255,0)"); lit.addColorStop(1, "rgba(0,0,0,.08)");
      c.fillStyle = lit; c.fillRect(cx - w / 2, cy - h / 2, w, h);
      c.restore();
    });
    const out = cv.getContext("2d")!;
    out.imageSmoothingQuality = "high";
    out.clearRect(0, 0, cv.width, cv.height);
    out.drawImage(body, x0 * dpr, y0 * dpr, cw * dpr, chh * dpr);
    // the links on the same press bands as the 3D case: upright, through the middles of each key's slanted ends, half
    // the gutter out, and over and under its row the room HIT gives it
    const u = cw / CASE.w, v = chh / KH;
    boxes.forEach((b, i) => {
      const a = o.keys[i]?.link; if (!a) return;
      const [up, down] = HIT.rows[ROW_OF[i]!], cut = b.h * CUT;
      const xa = b.x + cut / 2 - HIT.x, xb = b.x + b.w - cut / 2 + HIT.x, ya = b.y - up, yb = b.y + b.h + down;
      const s = a.style;
      s.transform = `translate(${(x0 + xa * u).toFixed(1)}px, ${(y0 + ya * v).toFixed(1)}px)`;
      s.width = `${((xb - xa) * u).toFixed(1)}px`; s.height = `${((yb - ya) * v).toFixed(1)}px`; s.clipPath = "none";
    });
    cv.dataset.state = "shown";
  };
  const ro = new ResizeObserver(lay);
  ro.observe(stage);
  lay();
  return {
    relabel(action, word, mark) {
      const i = o.keys.findIndex((k) => k.action === action);
      if (i < 0) return;
      words[i] = word === null ? { word: o.keys[i]!.word, mark: o.keys[i]!.mark } : { word, mark: mark ?? o.keys[i]!.mark };
      paintFace(i); lay();
    },
    destroy() { ro.disconnect(); cv.remove(); },
  };
}

if (root) {
  const figures = [...root.querySelectorAll<HTMLElement>("[data-kc]")];
  const trades = (tradesRaw as unknown as CaseTrade[]).filter((t) => figures.some((f) => f.dataset.kc === t.id));
  const painter = createPainter(trades, { namesRide: true, frames: [], memoryLines: true, steadyFigure: true });
  const badge = Promise.all(["lo", "hi", "white"].map((p) => picture(`/logos/pnl-mask-${p}.png`))).then(([lo, hi, white]) => ({ lo: lo!, hi: hi!, white: white! }), () => null);
  const skins = new Map(trades.map((t) => [t.id, skinFor(t)]));
  const frameOf = new Map<string, Promise<HTMLImageElement>>();
  for (const s of skins.values()) if (!frameOf.has(s.id)) frameOf.set(s.id, devicePixelRatio > 1.25 ? picture(frameFor2x(s)).catch(() => picture(frameFor(s))) : picture(frameFor(s)));
  const framesReady = Promise.all([...frameOf].map(async ([id, p]) => [id, await p] as const)).then((all) => new Map(all));
  Promise.all([painter.ready, framesReady, badge]).then(([, frames, marks]) => {
    const made: KeyedCase[] = [], byFig: { relabel: Flat["relabel"] }[] = [], kcOf = new Map<HTMLElement, KeyedCase>();
    for (const fig of figures) {
      const trade = trades.find((t) => t.id === fig.dataset.kc)!;
      const skin = skins.get(trade.id)!, frame = frames.get(skin.id)!;
      const stage = fig.querySelector<HTMLElement>("[data-kc-stage]")!, cv = stage.querySelector<HTMLCanvasElement>("canvas")!;
      const links = [...stage.querySelectorAll<HTMLAnchorElement>("a[data-action]")];
      const keys: KeyedKey[] = links.map((a) => ({ action: a.dataset.action as KeyAction, word: a.dataset.word ?? "", mark: a.dataset.mark as KeyMark, tone: a.dataset.tone as KeyedKey["tone"], link: a }));
      const ring = stage.querySelector<SVGSVGElement>("svg.kc-ring");
      const focus = ring ? { outer: ring.querySelector<SVGPathElement>("path.o")!, inner: ring.querySelector<SVGPathElement>("path.i")! } : null;
      const link = fig.dataset.kcPrint || undefined;
      // the caption on the case's own edges (laid on the stage's edges it overhangs the case by 40 to 46 css px a side)
      new ResizeObserver(() => { fig.style.setProperty("--kc-inset", `${Math.max(2, fitCase(stage.clientWidth, stage.clientHeight).x0).toFixed(1)}px`); }).observe(stage);
      const base = { painter, skin, trade, frame, badge: marks, keys, ...(link ? { link } : {}) };
      // while a lost context is away the flat case stands in for it, its links on the flat keys
      let stand: Flat | null = null;
      const onLost = (lost: boolean) => {
        if (lost) { stand ??= createFlat(stage, base); cv.dataset.state = "lost"; }
        else { stand?.destroy(); stand = null; cv.dataset.state = "shown"; }
      };
      const kc = forceFlat ? null : createKeyedCase(cv, { ...base, focus, stage, theme: themeNow(), reduced, front: params.has("front"), onLost, ...(hold != null && Number.isFinite(hold) ? { hold } : {}) });
      if (kc) {
        made.push(kc); kcOf.set(fig, kc);
        byFig.push({ relabel: (a, w, m) => (stand ? stand.relabel(a, w, m) : kc.relabel(a, w, m)) });
      } else {
        const flat = createFlat(stage, base);
        byFig.push({ relabel: flat.relabel });
      }
    }
    // every case opens together once all are built (so a second case's body never shows grey a second after the first
    // has opened)
    Promise.all(made.map((m) => m.built)).then(() => { for (const m of made) m.open(); });
    // The case goes live once it has played: a perps case follows the trader's open position on Hyperliquid
    // (live-feed.ts), a Solana coin case is marked to the coin's market cap from CoinGecko (live-coin.ts). ?replay=1 keeps
    // the replay, and the still (?still=1, the Discord picture) stays the trade as it was read.
    if (!params.has("still") && !params.has("replay")) {
      for (const fig of figures) {
        const trade = trades.find((t) => t.id === fig.dataset.kc)! as ShownTrade, shown = SHOWN.find((s) => s.id === trade.id);
        const kc = kcOf.get(fig);
        if (!kc) continue;
        const said = fig.querySelector<HTMLElement>("[data-kc-meaning]");
        // the case's sentence follows the same live figures as the case, once the case shows them: while the opening
        // replay runs, the case still shows the trade on its way, so the sentence waits and then names the latest reading
        // until then the sentence says it is the read, so it never passes for the figure the replay is showing
        const followed = (trade.board === "perps" && shown?.trader.startsWith("perps:")) || (trade.board !== "perps" && !!trade.mint && !!trade.gecko && trade.side === "buy");
        // while the opening replay runs the case shows the trade on its way: the sentence names no figure until it lands
        const atRead = () => `At PNL's read on ${day(trade.at)}: ${meaning(trade)}`;
        if (followed && said) said.textContent = "The case plays the trade from its entry, then follows it live.";
        let latest: LiveNow | null = null, landed = false, closed = false;
        const say = () => {
          if (!said || !landed) return;
          said.textContent = closed ? `${atRead()} The position has closed since.` : latest ? meaning(trade, latest) : atRead();
        };
        void kc.landed.then(() => { landed = true; say(); });
        // a reading that comes before the case has landed waits: the case may still be replaying the trade, and the
        // sentence never names a figure the case is not showing
        const live = (n: LiveNow) => { kc.live(n); latest = n; say(); };
        if (trade.board === "perps" && shown?.trader.startsWith("perps:") && (trade.side === "long" || trade.side === "short")) {
          // what the page says about the position follows what Hyperliquid says: live while the trader holds it; once it is
          // gone, the case stays the trade as PNL read it, and the page and its sentence say so, with the read's day
          const note = document.querySelector<HTMLElement>("[data-cs-live]"), noteText = note?.querySelector<HTMLElement>("span");
          const held = (open: boolean) => {
            if (note) note.dataset.state = open ? "open" : "closed";
            if (noteText) noteText.textContent = open ? "Live. Follows the open position on Hyperliquid." : `Closed since PNL's read on ${day(trade.at)}. The case shows the trade as it was read.`;
            if (!open) { closed = true; say(); }
          };
          followPerps({ wallet: shown.trader.slice("perps:".length), coin: trade.coin, side: trade.side }, live, held);
        } else if (trade.board !== "perps" && trade.mint && trade.gecko && trade.side === "buy") {
          followCoin({ mint: trade.mint, entryCap: trade.entry, sizeUsd: trade.sizeUsd, capScale: trade.gecko.capScale, since: Date.parse(trade.at) }, live);
        }
      }
    }
    Promise.all(made.map((m) => m.shown)).then(() => { document.body.dataset.ready = "1"; });
    // SHARE shares now: the system's share sheet where there is one, else the link is copied and
    // the key says so for a moment, with a check; without either, the link goes where its href does
    figures.forEach((fig, i) => {
      const a = fig.querySelector<HTMLAnchorElement>("a[data-action=share]"), say = document.querySelector<HTMLElement>("[data-kc-say]");
      const kc = byFig[i];
      if (!a) return;
      let back = 0;
      a.addEventListener("click", async (e) => {
        const url = a.dataset.share ?? a.href;
        e.preventDefault();
        if (typeof navigator.share === "function") {
          try { await navigator.share({ title: a.getAttribute("aria-label") ?? "PNL", url }); return; } catch (err) { if (err instanceof DOMException && err.name === "AbortError") return; }
        }
        try {
          await navigator.clipboard.writeText(url);
          if (say) say.textContent = "Link copied";
          kc?.relabel("share", "COPIED", "check");
          clearTimeout(back); back = window.setTimeout(() => { kc?.relabel("share", null); if (say) say.textContent = ""; }, 1600);
        } catch { location.href = a.href; }
      });
    });
    if (!made.length) document.body.dataset.ready = "1";
    document.addEventListener("pnl:theme", (e) => {
      const t = (e as CustomEvent<string>).detail === "dark" ? "dark" : "light";
      for (const m of made) m.setTheme(t);
    });
  }, (e) => { console.error("case-keys: the case could not load", e); });
}

// A TRADE KEY OPENS PNL'S OWN SMALL WINDOW OVER THE CASE, like a pop-up, where the viewer executes with their PNL
// wallet. BUY, SELL, LONG and SHORT link to the coin on pnl.meme
// with `do=<action>`; there the ticket opens on that side (or X's sign-in first, then the ticket), the viewer sets the amount
// and confirms with their PNL wallet. A case on another site is a guest frame whose storage is walled off from pnl.meme's
// session, so the money step runs on PNL's own page, in a window sized like a phone, centred over this one. The window is
// opened blank, cut from this page (`opener` null), then sent to the key's link. On a phone, or where windows are blocked,
// the key stays the plain link it is (its own tab). Telegram's bridge (embed-bridge.ts) takes the press first there.
const TRADE_KEYS = new Set(["buy", "sell", "long", "short"]);
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[data-action]") as HTMLAnchorElement | null;
  if (!a || !TRADE_KEYS.has(a.dataset.action ?? "") || matchMedia("(pointer: coarse)").matches) return;
  const w = Math.min(440, screen.availWidth), h = Math.min(780, screen.availHeight);
  const left = Math.round(window.screenX + (window.outerWidth - w) / 2), top = Math.round(window.screenY + (window.outerHeight - h) / 2);
  const win = window.open("", "pnl-trade", `popup,width=${w},height=${h},left=${left},top=${top}`);
  if (!win) return;
  e.preventDefault();
  win.opener = null;
  win.location.href = a.href;
  win.focus();
});
