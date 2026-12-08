// THE INTERACTIVE CASE: the showcase's own case, grown at its foot. Nothing above the old screen's foot changes: the
// screen, header, chart and figures are the painter's own layers (paint.ts), laid exactly as the showcase's gallery lays
// them, and the frame is the kit's case re-rendered taller by the kit's own drawCase (public/case/frames/pnl-keys.webp),
// which is the showcase's pnl.webp pixel for pixel above that line. What grows:
//   the screen, by one row under the existing figures: BUY | SELL on a spot case, LONG | SHORT on a perp
//   the coloured chin, by two rows under its badge and slot: PLAYER PASS | FOLLOW, then PNL COPY TRADER | SHARE
// The keys are real links laid over the case (keys-page.ts), never painted hit areas: a financial action is never an
// invisible canvas coordinate. This file holds where they sit and paints what is under them.
import { CASE, type CasePainter, type CasePainterExtras, type Layer, type Skin, type Trade } from "./contract";
import { chinWords } from "./paint";

/** The growth, in the kit's units (a case 1028 wide): the key rows, and under them a foot (17.6 %; at 24 % or more the
 * case reads as more than a small extension). A key is the case's own slanted tab (paint.ts `slant`):
 * KEY units tall on the chin, KEY_SCREEN on the screen (LONG / SHORT are one word each); the chin's rows stand PITCH apart,
 * 24 of bare lacquer between them. The screen's row stands 12 under the display's foot and 18 over the well's lip. The 3D
 * case (keyed.ts `HIT`) reaches each key's press area into the room over and under its row. The chin's keys are 60
 * tall so its foot reads as wide as its sides; the legend keeps its size. */
// The chin grows 184 rather than shrinking the gaps (at 140 it is crammed: badge to the first opening 3 css px, row to
// row 6.5, foot 17, beside a 31 px side margin), so the badge
// row, the two key rows and the foot share one rhythm: 30 of lacquer between the badge row and the first opening, 24
// between the rows' openings, and a foot of 64, the case's side margin (68 to a key, 62 to its opening).
export const GROW = { screen: 92, chin: 184 } as const;
export const KEY = 60, KEY_SCREEN = 62, PITCH = 96, PRESS = (PITCH - KEY) / 2;
/** The screen's row, from the display's foot. */
export const SCREEN_ROW = 12;
/** The chin's first key row, from the chin's top: 36 under the badge row's foot, so the last row's foot stands 64 over the
 * case's edge. */
export const CHIN_ROW1 = 136;
/** the grown case's height, and the old screen's foot: everything above it is the showcase's case */
export const KH = CASE.h + GROW.screen + GROW.chin;
const SW = CASE.w - 2 * CASE.bezel, SH = CASE.h - CASE.bezel - CASE.chin;
export const SAME_ABOVE = CASE.bezel + SH - CASE.screenRadius;

export type KeyAction = "buy" | "sell" | "long" | "short" | "player_pass" | "follow" | "copy" | "share";
/** One key: its action, its box in case units (the tab itself; the press area is PRESS more above and below), its look. */
export type KeyBox = { action: KeyAction; x: number; y: number; w: number; h: number; tone: "up" | "down" | "solid" | "navy" };

/** ONE GRID: every row on the same two columns inside the figures' own margins (paint.ts PAD 44 in the
 * well: x 68 to 960), one gutter, equal halves. The chin's PNL badge starts on the same left edge (the frame draws it
 * there) and its link ends on the right one. */
export const GRID = { left: CASE.bezel + 44, right: CASE.w - CASE.bezel - 44, gap: 20 } as const;
/** COPY TRADER's share of the chin's last row: the one key with the PNL badge is the case's hero, so
 * it takes 58 of every 100 units of its row and SHARE the rest. The wider face also lets every legend set larger: the
 * legends share one size, and COPY TRADER with its badge was the one that held it down. */
export const HERO_SHARE = 0.58;
/** the chin's badge row, from the chin's top: the badge, and the link centred on it, from +24 to +100 */
export const BADGE_ROW = { top: 24, h: 76 } as const;
/** Where the key deck starts, from the chin's top: the livery's slash (the white seam between the badge and the link) ends
 * here, so it never runs between the keys; the frame script heals it below this line. */
export const DECK_TOP = BADGE_ROW.top + BADGE_ROW.h + 12;
/** The printed link's room, ending on the grid's right edge (960): it starts no further left than 440, clear of the
 * livery's slash beside the badge (case x 395 to 423 on the badge row). */
export const LINK_BOX = 520;
/** The livery keys all take one lacquer, the case's lean half (its left, the badge's side) read over this box of the
 * frame (kit units, from the chin's top): a key set moulded in one colour, so no key changes colour along its length where
 * the livery's split runs under it. The porcelain COPY TRADER stays the one white key. */
export const DECK_SAMPLE = { x: CASE.bezel + 20, y: DECK_TOP, w: 120, h: 160 } as const;
/** Where the keys stand: the screen's row 12 under the old screen's foot, the chin's two rows under its badge row. */
export function keyBoxes(board: Trade["board"]): KeyBox[] {
  const { left, right, gap } = GRID, half = (right - left - gap) / 2, x2 = left + half + gap;
  // the last row as the 3D case has it (keyed-geometry.ts colSpan): COPY TRADER the wider key
  const wide = Math.round(2 * half * HERO_SHARE), x3 = left + wide + gap;
  const top = CASE.bezel + SH + SCREEN_ROW, chinTop = CASE.bezel + SH + GROW.screen, r1 = chinTop + CHIN_ROW1, r2 = r1 + PITCH;
  const spot = board !== "perps";
  return [
    { action: spot ? "buy" : "long", x: left, y: top, w: half, h: KEY_SCREEN, tone: "up" },
    { action: spot ? "sell" : "short", x: x2, y: top, w: half, h: KEY_SCREEN, tone: "down" },
    { action: "player_pass", x: left, y: r1, w: half, h: KEY, tone: "solid" },
    { action: "follow", x: x2, y: r1, w: half, h: KEY, tone: "navy" },
    { action: "copy", x: left, y: r2, w: wide, h: KEY, tone: "solid" },
    { action: "share", x: x3, y: r2, w: 2 * half - wide, h: KEY, tone: "navy" },
  ];
}

type Painter = CasePainter & CasePainterExtras;
type Sheet = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
const sheet = (w: number, h: number): Sheet => {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!; ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
};

/** The bed under the new row: the screen layer's own last colour (paint.ts `screen`, its gradient's end). */
const BED_FOOT = "#06070A";

/** Paints one grown case. `top` is the grown frame with the chin's words, kept at the kit's size; the screen's four layers
 * are painted at the painter's size and laid into the well exactly as the showcase's gallery lays them. */
export function createKeysCase(painter: Painter, skin: Skin, trade: Trade, frame: HTMLImageElement, link?: string) {
  const layers = new Map<Layer, Sheet>();
  const layer = (k: Layer, t: number): HTMLCanvasElement => {
    const { w, h } = painter.size(k);
    let s = layers.get(k);
    if (!s) { s = sheet(w, h); layers.set(k, s); }
    s.ctx.setTransform(1, 0, 0, 1, 0, 0); s.ctx.clearRect(0, 0, w, h);
    s.ctx.save(); painter.paint(k, s.ctx, skin, trade, t); s.ctx.restore();
    return s.canvas;
  };
  // the frame at its own resolution (the kit's size, or twice it for the @2x picture): the grown case, then the chin's
  // words where its chin now stands
  const fs = Math.max(1, Math.round(frame.naturalWidth / CASE.w));
  const top = sheet(CASE.w * fs, KH * fs);
  top.ctx.drawImage(frame, 0, 0, CASE.w * fs, KH * fs);
  // the link alone (no kicker), its ink centred on the badge's row, ending on the grid's right edge, clear of the badge
  top.ctx.save(); top.ctx.scale(fs, fs); top.ctx.translate(0, GROW.screen);
  chinWords(top.ctx, skin, trade, { right: GRID.right, cy: CASE.h - CASE.chin + BADGE_ROW.top + BADGE_ROW.h / 2, box: LINK_BOX, ...(link ? { link } : {}) });
  top.ctx.restore();
  // and its head at the showcase's own size: above the old screen's foot it is drawn from a sheet of the showcase's frame
  // layer's size, so a scaled case lands on the same pixels the showcase's does (a taller sheet resamples a shade apart)
  // (its source rectangle in the picture's own pixels: read in kit units from the @2x picture it was the top-left quarter,
  // twice the size, which clipped the flat case's right rim)
  const head = sheet(CASE.w * fs, CASE.h * fs);
  head.ctx.drawImage(frame, 0, 0, CASE.w * fs, CASE.h * fs, 0, 0, CASE.w * fs, CASE.h * fs);

  /** the well in a canvas w px wide, scaled exactly as the showcase scales its case of that width (gallery.ts `well`, with
   *  its height rounded from the width), so everything above the old screen's foot lands on the same pixels */
  const well = (w: number) => { const k = w / CASE.w, ky = Math.round((w * CASE.h) / CASE.w) / CASE.h; return { k, ky, x: CASE.bezel * k, y: CASE.bezel * ky, w: SW * k, h: SH * ky }; };
  return {
    /** the whole case at t seconds into its replay, into a canvas `heightFor` its width: the showcase's own still (gallery.ts
     *  `still`: the four layers into the well, then the frame), the bed's foot under the new row first */
    paint(cv: HTMLCanvasElement, t: number) {
      const w = cv.width, h = cv.height, c = cv.getContext("2d")!, s = well(w);
      c.imageSmoothingQuality = "high";
      c.clearRect(0, 0, w, h);
      c.fillStyle = BED_FOOT; c.fillRect(s.x, s.y + s.h - 1, s.w, GROW.screen * s.ky + 1);
      for (const k of ["screen", "header", "chart", "figures"] as const) c.drawImage(layer(k, k === "screen" || k === "header" ? 0 : t), s.x, s.y, s.w, s.h);
      const cut = Math.floor(SAME_ABOVE * s.ky) - 2;
      c.save(); c.beginPath(); c.rect(0, 0, w, cut); c.clip(); c.drawImage(head.canvas, 0, 0, w, CASE.h * s.ky); c.restore();
      c.save(); c.beginPath(); c.rect(0, cut, w, h - cut); c.clip(); c.drawImage(top.canvas, 0, 0, w, KH * s.ky); c.restore();
    },
    duration: painter.duration(trade),
  };
}

/** A grown case's canvas height for a width: the showcase's own height for that width, scaled on to the grown foot. */
export function heightFor(w: number): number {
  return Math.round((KH * Math.round((w * CASE.h) / CASE.w)) / CASE.h);
}
