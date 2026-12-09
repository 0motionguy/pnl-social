// THE KEYED CASE: one PNL share case as the home hero shows it (stack.ts), grown at its foot, with six real keys.
// The same lacquer, the same studio, the same glass and the light in it, the same four
// painted sheets in the well; under the display a dark key bed with BUY | SELL (LONG | SHORT), on the chin four
// porcelain keycaps in their gaps. The keys are physical: they rise out of the body when the case opens, travel under a
// finger, and throw their shadow on the lacquer.
//
// Every key is a real link (<a>, the case action route's grammar), laid every frame over its key's projected outline
// and clipped to it: never a canvas hit area, so a financial action is never an invisible canvas coordinate.
//
// Interaction: press on pointer-down; springs at a damping ratio of 1 for the travel, a hair of rebound on release;
// interruptible. Ease-out entries, 50 ms stagger, hover for fine pointers only, reduced motion as a calm tier. No tap
// flash, manipulation, pan-y canvas. Names, visible focus on every ground, 44 px rows. One signature: the keycaps; quiet
// chrome; the case carries the colour.
import { CanvasTexture, Color, CustomBlending, DoubleSide, Euler, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, SRGBColorSpace, Scene, Vector3, VSMShadowMap, WebGLRenderer } from "three";
// PLAYER PASS wears a ticket (an ID badge read as a box in a box)
import passSvg from "@phosphor-icons/core/assets/fill/ticket-fill.svg?raw";
import followSvg from "@phosphor-icons/core/assets/fill/user-plus-fill.svg?raw";
import shareSvg from "@phosphor-icons/core/assets/fill/share-fat-fill.svg?raw";
// COPIED says it with a check (so the share arrow never stays while the key says COPIED)
import checkSvg from "@phosphor-icons/core/assets/fill/check-fat-fill.svg?raw";
import { CASE, type CasePainter, type CasePainterExtras, type CaseTrade, type Layer, type Skin, type Trade } from "./contract";
import { BED_K, BED_TOP, CAP, CHIN_PROUD, CUT, KEY, KH, buildKeyedGeometry, grown, keyBox, keySeats, slantCorners, sy, type KeySeat } from "./keyed-geometry";
import { BADGE_ROW, CHIN_ROW1, DECK_SAMPLE, GRID, GROW, KEY_SCREEN, LINK_BOX, PITCH, SCREEN_ROW, type KeyAction } from "./keys";
import { REPLAY_ENTRY, chinWords, retrace } from "./paint";
import { PX, RIM, T, W, Z } from "./stack-geometry";
import { calmLacquer, glassLight, lightGlass, lightSheet, runBeam, sendBeam } from "./stack-light";
import { Spring, clamp01, easeInOut, easeOut, easeTurn, lerp, span } from "./stack-motion";
import { buildStudio } from "./stack-studio";

type Inner = Exclude<Layer, "frame">;
const SHEETS: Inner[] = ["screen", "header", "chart", "figures"];
const SEAT_INK = { light: new Color(0x0b0d12), dark: new Color(0x05060a) };
const WALL_INK = new Color(0x06070b);
const WHITE = new Color(0xffffff);

/** What a key shows beside its word: the return tab's triangle (up, down), an icon, or the PNL badge. */
export type KeyMark = "up" | "down" | "pass" | "follow" | "share" | "copy" | "check";
/** up, down: the screen's lit acrylic; livery: a chin key cut from the case's own lacquer (the body's print runs on across
 * its face); porcelain: the one white key, the hero, which carries the PNL badge. */
export type KeyTone = "up" | "down" | "porcelain" | "livery";
export type KeyedKey = { action: KeyAction; word: string; mark: KeyMark; tone: KeyTone; link: HTMLAnchorElement };
export type KeyedCaseOptions = {
  painter: CasePainter & CasePainterExtras;
  skin: Skin;
  trade: Trade;
  /** the PNL case frame grown at its foot (public/case/frames/pnl-keys.webp) */
  frame: HTMLImageElement;
  /** the PNL badge's three masks (its navy, its red, its white) */
  badge: { lo: HTMLImageElement; hi: HTMLImageElement; white: HTMLImageElement } | null;
  /** the six keys, in the seats' order: the bed's two, then the chin's rows */
  keys: KeyedKey[];
  /** the link the chin prints (SHARE hands on this same address); the painter's own otherwise */
  link?: string;
  /** the context was lost (true; nothing is drawn until it comes back) or restored (false): the page lays the flat case
   *  and its links meanwhile */
  onLost?: (lost: boolean) => void;
  /** the focus ring's two strokes (white outside, ink inside), drawn on the focused key's outline */
  focus: { outer: SVGPathElement; inner: SVGPathElement } | null;
  /** the box the canvas fills and the links are laid in */
  stage: HTMLElement;
  theme: "light" | "dark";
  reduced: boolean;
  /** the case square to the viewer, not turned toward the key lamp (the Telegram post's picture faces the viewer) */
  front?: boolean;
  /** for stills and tests: this key is held down */
  hold?: number;
};
export type KeyedCase = {
  setTheme(t: "light" | "dark"): void; destroy(): void;
  /** built and uploaded, out of sight */
  built: Promise<void>;
  /** the opening: the page opens every case together, once all are built */
  open(): void;
  /** the opening has played (or the case is out of view and ready) */
  shown: Promise<void>;
  /** the opening replay has reached the trade's last point: from here on the case shows live figures as they come, so a
   *  caption beside it may follow them too without naming figures the case does not show yet */
  landed: Promise<void>;
  /** a key says something else for a moment (SHARE: COPIED, with its mark); null puts its own word back */
  relabel(action: KeyAction, word: string | null, mark?: KeyMark): void;
  /** the position is open and moved (live-feed.ts): the case stops replaying and shows it as it stands now */
  live(now: LiveNow): void;
};
/** An open position as it stands: the mark price, what it makes, its return on margin, its size at the mark, and when. */
/** `path`: readings between the case's last point and this one, oldest first (a coin's candles since the trade) */
export type LiveNow = { now: number; pnlUsd: number; pnlPct: number; sizeUsd: number; at: number; path?: [number, number][] };

// ---- the keys' faces ----
/** The case's own colours: the return tab's green and red on the dark screen, the kit's tag white on the chin. A face is
 * lit from above, so it runs from a lighter top to a deeper foot (`fill` is its middle, what its press flashes). */
const FACE = {
  // the dark legends are true black (the light on a face lifts its ink as much as its colour, so on
  // the coral and the lilac the rendered contrast fell to 4.1-4.4:1 from a near-black ink)
  up: { fill: "#22C55E", top: "#2CD46B", foot: "#1BAF50", ink: "#000000" },
  down: { fill: "#E5484D", top: "#EF575C", foot: "#D23D42", ink: "#000000" },
  // the hero's legend is in the badge's own navy, so the porcelain key reads as PNL's, not a blank
  porcelain: { fill: "#F3F3F4", top: "#FBFBFC", foot: "#E3E3E7", ink: "#012864" },
} as const;
/** a livery key's ink: the kit's tag white on a dark lacquer, the porcelain's ink on a light one */
const LIVERY_INK = { light: "#FCFBFC", dark: "#000000" } as const;
/** What lies under a livery key: the case's print over the key's own box, so the body's colour and its seams run on
 * across the face. */
export type KeyGround = { image: HTMLImageElement; box: { x: number; y: number; w: number; h: number } };
const BADGE_INK = { lo: "#012864", hi: "#DB0312", white: "#FCFBFC" } as const;
/** canvas pixels per kit unit on a key's face */
const LEG = 2.4;
const pathOf = (svg: string) => new Path2D(/ d="([^"]+)"/.exec(svg)?.[1] ?? "");
const ICONS: Partial<Record<KeyMark, Path2D>> = {};
const icon = (m: KeyMark) => (ICONS[m] ??= pathOf(m === "pass" ? passSvg : m === "follow" ? followSvg : m === "check" ? checkSvg : shareSvg));
/** the legend's type: the case's label face (paint.ts `lab`: Hanken Grotesk 800 italic, caps). Tracked a little, not as
 * the kit's small labels are: on a key the word has to fill the face, never read as microtext. */
const LABEL = (size: number) => `italic 800 ${size}px "PNL Case Label", "Hanken Grotesk", system-ui, sans-serif`;
const TRACK = 0.03;
/** the marks beside the words: the return tab's triangle, a filled icon (an outline icon reads small and faint), and the
 * PNL badge at three fifths of its key's height so its three colours read at 1x */
const MARK = { tri: 28, icon: 42, badgeH: 40, gap: 12 } as const;
/** the room a legend keeps from the face's slanted ends */
const LEG_PAD = 10;

function markWidth(m: KeyMark, badge: KeyedCaseOptions["badge"]): number {
  if (m === "up" || m === "down") return MARK.tri;
  if (m === "copy") return badge ? (MARK.badgeH * badge.lo.naturalWidth) / Math.max(1, badge.lo.naturalHeight) : 0;
  return MARK.icon;
}
/** The word's width at a size, in kit units (the tracking after its last letter is not counted). */
function wordWidth(c: CanvasRenderingContext2D, word: string, size: number): number {
  c.font = LABEL(size * LEG); c.letterSpacing = `${size * TRACK * LEG}px`;
  return c.measureText(word).width / LEG - size * TRACK;
}
/** One size for every legend: the largest (at most 42) at which each still clears its own face's slanted ends (`faceW`, kit
 * units, one per key: COPY TRADER's face is the wider one). */
export function legendSize(keys: { word: string; mark: KeyMark }[], badge: KeyedCaseOptions["badge"], faceW: readonly number[]): number {
  const c = document.createElement("canvas").getContext("2d")!;
  let size = 42;
  for (const [i, k] of keys.entries()) {
    const room = (faceW[i] ?? faceW[0]!) - 2 * KEY.h * CUT - 2 * LEG_PAD;
    const mw = markWidth(k.mark, badge), w = wordWidth(c, k.word, size) + (mw ? mw + MARK.gap : 0);
    if (w > room) size = Math.max(24, Math.floor(size * ((room - (mw ? mw + MARK.gap : 0)) / (w - (mw ? mw + MARK.gap : 0)))));
  }
  return size;
}
/** What every livery key is read from: one box of the frame left of the livery's split under the badge row (keys.ts
 * DECK_SAMPLE), so the chin's lacquer keys are one set in one colour (read from each key's own place, PLAYER PASS came
 * out navy with a quarter of its length on the red half, and COPY TRADER straddled the split). */
export const liveryGround = (frame: HTMLImageElement): KeyGround => ({ image: frame, box: { x: DECK_SAMPLE.x, y: BED_K.y1 + DECK_SAMPLE.y, w: DECK_SAMPLE.w, h: DECK_SAMPLE.h } });
/** Paints a key's face and legend; answers the face's middle colour (what a press flashes). */
export function paintLegend(cv: HTMLCanvasElement, wk: number, hk: number, key: KeyedKey, size: number, badge: KeyedCaseOptions["badge"], ground: KeyGround | null): string {
  cv.width = Math.round(wk * LEG); cv.height = Math.round(hk * LEG);
  const c = cv.getContext("2d", { willReadFrequently: key.tone === "livery" })!;
  let ink: string, fill: string;
  if (key.tone === "livery" && ground) {
    // A keycap is one moulded part (so the seam's white line never runs through a key): the key is the
    // lacquer that covers most of its box in the print, one colour, and the seam stays on the body round it. The print is
    // read at its own finest scale; its colours binned at 32 levels a channel, the largest bin's members averaged.
    const s = ground.image.naturalWidth / CASE.w, b = ground.box;
    c.drawImage(ground.image, b.x * s, b.y * s, b.w * s, b.h * s, 0, 0, cv.width, cv.height);
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    const bins = new Map<number, [number, number, number, number]>();
    for (let i = 0; i < d.length; i += 4 * 3) {
      const at = ((d[i]! >> 5) << 6) | ((d[i + 1]! >> 5) << 3) | (d[i + 2]! >> 5);
      const e = bins.get(at) ?? [0, 0, 0, 0];
      e[0] += d[i]!; e[1] += d[i + 1]!; e[2] += d[i + 2]!; e[3]++;
      bins.set(at, e);
    }
    let most: [number, number, number, number] = [0, 0, 0, 1];
    for (const e of bins.values()) if (e[3] > most[3]) most = e;
    let r = most[0] / most[3], gg = most[1] / most[3], bl = most[2] / most[3];
    const lum = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
    const Lof = (a: number, b2: number, c2: number) => 0.2126 * lum(a) + 0.7152 * lum(b2) + 0.0722 * lum(c2);
    const L = Lof(r, gg, bl);
    // white ink while it holds 4.5:1 on the face, the dark ink otherwise
    ink = (1.05) / (L + 0.05) >= 4.5 ? LIVERY_INK.light : LIVERY_INK.dark;
    // A mid-tone lacquer (Phantom's lilac, 5.3:1 for black in the print) loses its margin in the render: the clearcoat
    // lifts the ink, and a render measured 4.3:1 on the lit key. Such a key is moulded a shade lighter than its body,
    // just enough for 7:1 in the print (black on L 0.30), as a keycap in a lighter tint of its case's colour; never more
    // than a fifth of the way to white. A dark lacquer with white ink (PNL's navy, 15.7:1) is left as it is.
    // Every livery key is moulded at least a tenth of the way lighter than its body (otherwise, on PNL's navy half a key
    // stands 1.06:1 to the lacquer round it and reads only by its socket's shadow): a separate part, a step lighter.
    const at = (t: number) => [r + (255 - r) * t, gg + (255 - gg) * t, bl + (255 - bl) * t] as const;
    let lift = 0.1;
    if (ink === LIVERY_INK.dark && (L + 0.05) / 0.05 < 7) {
      let lo = 0, hi = 0.2;
      for (let n = 0; n < 12; n++) { const mid = (lo + hi) / 2; if (Lof(...at(mid)) >= 0.3) hi = mid; else lo = mid; }
      lift = Math.max(lift, hi);
    }
    [r, gg, bl] = at(lift);
    if (ink === LIVERY_INK.light && (1.05) / (Lof(r, gg, bl) + 0.05) < 4.5) ink = LIVERY_INK.dark;
    fill = `rgb(${Math.round(r)},${Math.round(gg)},${Math.round(bl)})`;
    c.fillStyle = fill; c.fillRect(0, 0, cv.width, cv.height);
    const lightG = c.createLinearGradient(0, 0, 0, cv.height);
    lightG.addColorStop(0, "rgba(255,255,255,.13)"); lightG.addColorStop(0.42, "rgba(255,255,255,0)");
    lightG.addColorStop(0.62, "rgba(0,0,0,0)"); lightG.addColorStop(1, "rgba(0,0,0,.16)");
    c.fillStyle = lightG; c.fillRect(0, 0, cv.width, cv.height);
  } else {
    const face = FACE[key.tone === "livery" ? "porcelain" : key.tone];
    const g = c.createLinearGradient(0, 0, 0, cv.height);
    g.addColorStop(0, face.top); g.addColorStop(0.5, face.fill); g.addColorStop(1, face.foot);
    c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    ink = face.ink; fill = face.fill;
  }
  c.scale(LEG, LEG);
  const mw = markWidth(key.mark, badge), ww = wordWidth(c, key.word, size), total = ww + (mw ? mw + MARK.gap : 0);
  // the group sits on the face's middle, a hair right of it: the italic leans right, so its ink reads centred
  let x = (wk - total) / 2 + 2;
  const cy = hk / 2;
  c.fillStyle = ink;
  if (key.mark === "up" || key.mark === "down") {
    const s = key.mark === "up" ? 1 : -1, ax = x + MARK.tri / 2;
    c.beginPath(); c.moveTo(ax - 15, cy + 11 * s); c.lineTo(ax + 15, cy + 11 * s); c.lineTo(ax, cy - 13 * s); c.closePath(); c.fill();
  } else if (key.mark === "copy" && badge) {
    const bw = Math.round(mw * LEG), bh = Math.round(MARK.badgeH * LEG), out = document.createElement("canvas"), one = document.createElement("canvas");
    out.width = one.width = bw; out.height = one.height = bh;
    const o = out.getContext("2d")!, q = one.getContext("2d")!;
    for (const part of ["lo", "hi", "white"] as const) {
      q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, bw, bh); q.drawImage(badge[part], 0, 0, bw, bh);
      q.globalCompositeOperation = "source-in"; q.fillStyle = BADGE_INK[part]; q.fillRect(0, 0, bw, bh);
      o.drawImage(one, 0, 0);
    }
    c.drawImage(out, x, cy - MARK.badgeH / 2, mw, MARK.badgeH);
  } else if (mw) {
    c.save(); c.translate(x, cy - MARK.icon / 2); c.scale(MARK.icon / 256, MARK.icon / 256); c.fill(icon(key.mark)); c.restore();
  }
  if (mw) x += mw + MARK.gap;
  c.font = LABEL(size); c.letterSpacing = `${size * TRACK}px`;
  const m = c.measureText("H"), capH = m.actualBoundingBoxAscent;
  c.fillText(key.word, x, cy + capH / 2);
  return fill;
}

/** A spring with enough substeps to hold a stiff key at any frame rate. Damping ratio and response (seconds), as UI
 * springs are usually specified. */
class KeySpring {
  x: number; v = 0; target: number; private k = 1; private c = 1;
  constructor(x: number, ratio: number, response: number) { this.x = x; this.target = x; this.tune(ratio, response); }
  tune(ratio: number, response: number) { this.k = (2 * Math.PI / response) ** 2; this.c = 2 * ratio * Math.sqrt(this.k); }
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
  }
  get resting() { return Math.abs(this.v) < 1e-5 && Math.abs(this.target - this.x) < 1e-5; }
}

type Surface = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: CanvasTexture };
type KeyState = {
  key: KeyedKey; seat: KeySeat; mesh: Mesh; mat: MeshPhysicalMaterial; shade: MeshBasicMaterial; shadow: Mesh; legend: Surface;
  /** what a livery key's face is read from */
  under: KeyGround | null;
  rest: number; travel: number; rise: KeySpring; press: KeySpring; lift: KeySpring; risen: boolean;
  /** when its rise began (Infinity before), and how far it has faded in (0..1) */
  riseAt: number; seen: number;
  down: boolean; hover: boolean; focused: boolean; flashT0: number; tone: Color;
  /** the link's last layout, so an unchanged frame writes nothing */
  laid: string;
};

/** The rest pose: turned toward the key lamp far enough that the slab's side and the keys' skirts read (the hero's queue
 * turns 0.44; one case to read and press, less). */
const REST = { yaw: 0.28, pitch: 0.12 } as const;
/** How far a key moves: down under a press (a chin key nearly flush with the lacquer, a screen key as far into its
 * cut-out in the glass), up under a pointer (a lift of 11 or 12 thousandths reads as 1 css px at 1280, so the face must
 * travel >= 3 px pressed and >= 2 px lifted at the case's lean). */
const TRAVEL = { chin: 0.0225, screen: 0.025, lift: 0.016 } as const;
/** the soft dark under a key at rest, of what it is under a lifted key (the contact shadow deepens 40 % on a hover) */
const SHADOW_REST = 0.72;
/** of that, what a key nearly flush in its socket (before the opening's rise) leaves */
const SHADOW_SUNK = 0.45;
/** the cool line a pointer brings up on a chin key's round-over and skirt (sheen: the grazing light), at its full lift */
const RIM_LIGHT = new Color(0xa9c6ff).multiplyScalar(0.55);
/** the opening's beats from the moment the case opens: it turns in (1.4 s, held at its start pose for the fade), the
 * display wakes as the light crosses it, then the keys rise out of the body, the screen's first, 60 ms apart */
// The turn starts from 0.9 rad (0.28 + 0.62) so it is seen; the keys come up with the wake, not after it, so no socket
// stands empty; each rises RISE.from over RISE.dur on a strong ease-out (quint, the curve of
// cubic-bezier(0.23, 1, 0.32, 1)), 55 ms apart: a rise you can see, nothing pops.
// No socket is ever empty (empty sockets read as a skeleton or a broken load). Every key is there from the first frame,
// nearly flush with the lacquer (20 of its 24 sunk), and comes up out of the body as the display wakes; nothing fades in.
const OPEN = { hold: 0.28, turn: 1.2, rise: 0.6, step: 0.055, yaw: 0.62, pitch: 0.07 } as const;
const RISE = { from: 20 * PX, dur: 0.36 } as const;
/** The display is on from the first frame and the opening sends no light across it (the hero's wake, the display dark
 *  until a beam switches it on, reads here as an empty black screen for a second, then a hard bright wipe; even a softer
 *  pass reads as a hard streak). Between replays the light passes once, faintly: a pass, never a wipe. A screen key's
 *  press keeps its own light (an event). */
const PASS = { peak: 0.22, white: 0.45 } as const;
/** the glass's reflection of the studio while the case turns in, of its rest (the pane turns through the studio's panel
 *  and at full strength lays a grey veil over the top of the screen; at 0.3 still a veil of 65 levels) */
const OPEN_GLASS = 0.1;
/** the opening's frames drawn unseen before it shows */
const WARM = 3;
/** the replay's repaint ceiling per case: two cases share the page, each repaint sends two full sheets */
const REPLAY_FPS = 20;
/** and of the body's lacquer (at full strength the whole case goes 35 to 128 and settles at 72 as its clearcoat turns
 *  through the same panel) */
const OPEN_BODY = 0.6;
const easeOutQuint = (x: number) => 1 - (1 - x) ** 5;
/** A chin key at rest is a shade under its print (a separate part, a hair deeper than the body); a pointer over it brings
 * it up to its print and past (a hover that moves a key's colour by about 1 % is invisible; the aim is 10 %). */
// A press darkens a lacquer key by `press` and its reflections by `env`; the porcelain only a little (at -14.5 % the
// white key reads as greyed out, disabled), so its travel and tightened shadow say the press, not its colour.
// A lacquer key rests a shade under the body's own lacquer (0.94), so it reads as a part of its own and its ink keeps 4.5:1
// with room on the lightest skin (Phantom's PLAYER PASS measures 4.5 on the dark page at 0.9).
const SHADE = { rest: 0.94, hover: 0.3, glow: 0.12, press: 0.3, env: 0.42, porcelain: { rest: 0.86, hover: 0.44, press: 0.05, env: 0.12 } } as const;
const shadeOf = (tone: KeyTone) => (tone === "porcelain" ? SHADE.porcelain : SHADE);
/** A press area: half the gutter on each side, and over and under its row (kit units) the room its row has: the bed's
 * margins on the screen; on the chin, the lacquer between the badge row and the first row, half the gap between the rows,
 * and down to the case's edge under the last row. */
export const HIT = {
  x: KEY.gutter / 2,
  // the rows are low (17.6 % growth), so each press area takes its row's whole share to hold a phone's 44 px. The press
  // areas are upright bands, so every unit of reach counts at the key's middle.
  // Nothing printed is under a press area (otherwise a tap on the printed link would follow the trader). The screen's
  // row takes the display's last 42 and runs down over the lip to 8 short of the badge row; the first chin row starts 8 under the badge row's foot
  // (its 36 units of lacquer, a taller chin's); the rows meet on the line between them (96 apart now); the last runs down
  // to the case's edge.
  rows: { screen: [42, GROW.screen - SCREEN_ROW - KEY_SCREEN + BADGE_ROW.top - 8], chin1: [CHIN_ROW1 - (BADGE_ROW.top + BADGE_ROW.h) - 8, (PITCH - KEY.h) / 2], chin2: [(PITCH - KEY.h) / 2, CASE.chin + GROW.chin - (CHIN_ROW1 + PITCH + KEY.h)] } as Record<KeySeat["row"], [number, number]>,
} as const;
/** A slanted outline with rounded corners, as points (each corner a quadratic curve through it, eased by r along both of
 * its edges), so the focus ring hugs the keycap's own round-over instead of reading as a debug box. */
function roundedSlant(cx: number, cy: number, w: number, h: number, r: number, n = 5): [number, number][] {
  const p = slantCorners(cx, cy, w, h), out: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    const a = p[(i + 3) % 4]!, b = p[i]!, c = p[(i + 1) % 4]!;
    const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const t1 = Math.min(r, ab / 2) / ab, t2 = Math.min(r, bc / 2) / bc;
    const p1 = [b[0] + (a[0] - b[0]) * t1, b[1] + (a[1] - b[1]) * t1], p2 = [b[0] + (c[0] - b[0]) * t2, b[1] + (c[1] - b[1]) * t2];
    for (let j = 0; j <= n; j++) {
      const t = j / n, u = 1 - t;
      out.push([u * u * p1[0]! + 2 * u * t * b[0] + t * t * p2[0]!, u * u * p1[1]! + 2 * u * t * b[1] + t * t * p2[1]!]);
    }
  }
  return out;
}
/** each chin key stands in its own opening (so the keys never read as embossed bumps): the lacquer round it a
 * third darker in a band WELL_BAND wide, as a keyboard's key sits in its hole */
export const WELL_BAND = 6;
export function tabPath(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, r: number) {
  const cut = h * CUT, p: [number, number][] = [[cx - w / 2 + cut, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2 - cut, cy + h / 2], [cx - w / 2, cy + h / 2]];
  c.beginPath(); c.moveTo((p[3]![0] + p[0]![0]) / 2, (p[3]![1] + p[0]![1]) / 2);
  for (let i = 0; i < 4; i++) { const a = p[i]!, b = p[(i + 1) % 4]!; c.arcTo(a[0], a[1], b[0], b[1], r); }
  c.closePath();
}

/** WebGL 2 or nothing: three.js logs its own errors when it cannot get a context, so ask a throwaway canvas first. */
function webgl2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

export function createKeyedCase(canvas: HTMLCanvasElement, o: KeyedCaseOptions): KeyedCase | null {
  if (!webgl2()) return null;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const { painter, skin, trade, reduced } = o;
  const restPose = o.front ? { yaw: 0, pitch: 0 } : REST;
  let theme = o.theme;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  // the key lamp's 2048 soft shadow is drawn again only when something that throws it moved (shadowDirty below): drawn
  // every frame it held the page at 14 frames a second, two cases on it, even with the case at rest
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new Scene();
  const studio = buildStudio(renderer);
  scene.add(studio.key, studio.key.target);
  // one case, so the key lamp's shadow is drawn over that case alone: sharp enough for a keycap's 13 thousandths
  const sc = studio.key.shadow.camera;
  sc.left = -1.1; sc.right = 1.1; sc.top = 1.25; sc.bottom = -1.25; sc.updateProjectionMatrix();
  studio.key.shadow.mapSize.set(2048, 2048); studio.key.shadow.radius = 7; studio.key.shadow.blurSamples = 20;
  studio.key.shadow.bias = -0.0003; studio.key.shadow.normalBias = 0.002;
  const camera = new PerspectiveCamera(18, 1, 0.5, 40);
  camera.position.set(0, 0, 9);
  const rig = new Group(); rig.rotation.order = "XYZ"; scene.add(rig);
  const body = new Group(); rig.add(body);

  const geo = buildKeyedGeometry();
  const surface = (w: number, h: number, sheet: boolean, live = false): Surface => {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    // a sheet sent again while the trade replays is kept in memory (willReadFrequently): drawn on the GPU, each send into
    // the sRGB texture read the whole canvas back first and stalled the page at 14 to 32 frames a second (measured:
    // 56 to 127 frames in 4 s as it was, 802 to 883 with those sends held back)
    const ctx = cv.getContext("2d", live ? { willReadFrequently: true } : undefined)!; ctx.imageSmoothingQuality = "high";
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = maxAniso; tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter;
    tex.premultiplyAlpha = sheet;
    return { canvas: cv, ctx, tex };
  };

  // ---- the body: the PNL case frame as its print, the chin's link where the grown chin holds it ----
  const print = surface(CASE.w, KH, false);
  {
    const c = print.ctx;
    c.fillStyle = "#07080c"; c.fillRect(0, 0, CASE.w, KH);
    c.drawImage(o.frame, 0, 0, CASE.w, KH);
    c.save(); c.translate(0, GROW.screen);
    chinWords(c, skin, trade, { right: GRID.right, cy: CASE.h - CASE.chin + BADGE_ROW.top + BADGE_ROW.h / 2, box: LINK_BOX, ...(o.link ? { link: o.link } : {}) });
    c.restore();
    // the chin keys' openings (the key covers all but the band)
    for (const k of keySeats()) {
      if (k.place !== "chin") continue;
      const b = keyBox(k.row, k.col), g = grown(b.w, b.h, WELL_BAND);
      tabPath(c, b.x + b.w / 2, b.y + b.h / 2, g.w, g.h, CAP.r / PX + WELL_BAND);
      c.fillStyle = "rgba(0,0,0,.32)"; c.fill();
    }
    print.tex.needsUpdate = true;
  }
  const coat = new MeshPhysicalMaterial({ map: print.tex, roughness: 0.38, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, emissive: 0xffffff, emissiveMap: print.tex, emissiveIntensity: 0 });
  const back = new MeshPhysicalMaterial({ color: 0x15171d, roughness: 0.4, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.14 });
  calmLacquer(coat); calmLacquer(back);
  {
    // the back takes the body's own colour, read off the print's left side (the hero does the same, stack.ts dress())
    const t = document.createElement("canvas"); t.width = t.height = 1;
    const tc = t.getContext("2d", { willReadFrequently: true })!;
    tc.drawImage(print.canvas, CASE.w * 0.008, KH * 0.3, CASE.w * 0.009, KH * 0.3, 0, 0, 1, 1);
    const d = tc.getImageData(0, 0, 1, 1).data;
    back.color.setRGB(d[0]! / 255, d[1]! / 255, d[2]! / 255, SRGBColorSpace).multiplyScalar(0.8);
  }
  const tone = new Color().setStyle(painter.tone?.(skin, trade) ?? "#22C55E");
  const light = new Color();
  {
    const a = { h: 0, s: 0, l: 0 }, b = { h: 0, s: 0, l: 0 };
    back.color.getHSL(a); tone.getHSL(b);
    const dh = Math.abs(a.h - b.h), near = Math.min(dh, 1 - dh) < 0.09 && a.s > 0.22 && a.l > 0.05;
    light.copy(tone).lerp(WHITE, near ? 0.78 : 0.12);
  }
  const ledge = new MeshBasicMaterial({ color: SEAT_INK[theme].clone(), toneMapped: false });
  const wall = new MeshBasicMaterial({ color: WALL_INK.clone(), toneMapped: false, vertexColors: true });
  const floorMat = new MeshBasicMaterial({ color: 0x030408, toneMapped: false });
  // the key bed: the screen sheet's own ink at its foot (paint.ts `screen`, #06070A), unlit as the sheets are, under the
  // same pane of glass, so the display runs on into it as one screen (a lit matte bed reads a step darker than the
  // display, under a rim that stops at the display's foot). Its walls and the filler behind the
  // display's foot are that ink too, so no step shows from any lean.
  const SCREEN_INK = 0x06070a;
  const bedMat = new MeshBasicMaterial({ color: SCREEN_INK, toneMapped: false });
  const bedWall = new MeshBasicMaterial({ color: SCREEN_INK, toneMapped: false });
  const footMat = new MeshBasicMaterial({ color: SCREEN_INK, toneMapped: false });
  // dev only: `?debug=parts` paints each part of the well one pure colour, so a probe can tell which part makes an edge
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("debug") === "parts") {
    bedMat.color.set(0xff0000); bedWall.color.set(0xff00ff); footMat.color.set(0x0000ff);
    wall.color.set(0x00ff00); ledge.color.set(0xffff00); floorMat.color.set(0x00ffff);
  }
  // dev only: `?debug=perf` hands a probe the renderer and the scene, to find what a frame costs
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("debug") === "perf") ((window as unknown as { __kc?: unknown[] }).__kc ??= []).push({ renderer, scene });
  // the soft dark under each key's foot (black; the geometry's alpha is the darkness)
  const seatMat = new MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shell = new Mesh(geo.body, [coat, back]); shell.castShadow = true; shell.receiveShadow = true;
  const lining = new Mesh(geo.lining, [ledge, wall]);
  const plate = new Mesh(geo.plate, back);
  const floor = new Mesh(geo.floor, floorMat);
  const bed = new Mesh(geo.bed, [bedMat, bedWall]);
  const foot = new Mesh(geo.foot, footMat);
  body.add(shell, lining, plate, floor, bed, foot);

  // ---- the display: the showcase's four sheets under the glass, and the light in that glass ----
  const glow = glassLight();
  const sheetSize = painter.size("screen");
  const surf = {} as Record<Inner, Surface>, mat = {} as Record<Inner, MeshBasicMaterial>;
  SHEETS.forEach((k, i) => {
    surf[k] = surface(sheetSize.w, sheetSize.h, true, k === "chart" || k === "figures");
    // the chart and the figures are sent again while the trade replays: no mipmap chain rebuilt each time (frames
    // were 90-100 ms apart with it, two cases on the page); the case shows them near 1:1, so linear holds
    if (k === "chart" || k === "figures") { surf[k].tex.generateMipmaps = false; surf[k].tex.minFilter = LinearFilter; }
    mat[k] = new MeshBasicMaterial({ map: surf[k].tex, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false, toneMapped: false });
    lightSheet(mat[k], glow, Z.glass - Z[k]);
    const m = new Mesh(geo.pane, mat[k]); m.position.z = Z[k]; m.renderOrder = 1 + i;
    body.add(m);
  });
  const glassMat = new MeshPhysicalMaterial({ color: 0x000000, roughness: 0.1, metalness: 0, transparent: true, opacity: 0, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false });
  lightGlass(glassMat, glow, geo.rim);
  const glass = new Mesh(geo.glass, glassMat); glass.position.z = Z.glass; glass.renderOrder = 6;
  body.add(glass);
  let paintFailed = false;
  /** the replay time each sheet was last painted at, to paint it again at a new size */
  const done = painter.duration(trade);
  const sheetT = { screen: done, header: done, chart: done, figures: done } as Record<Inner, number>;
  function paintSheet(k: Inner, t: number) {
    const s = surf[k];
    sheetT[k] = t;
    s.ctx.setTransform(1, 0, 0, 1, 0, 0); s.ctx.clearRect(0, 0, s.canvas.width, s.canvas.height);
    s.ctx.save();
    // the painter draws in its own units; a sheet sized to the case on screen takes them scaled
    s.ctx.setTransform(s.canvas.width / sheetSize.w, 0, 0, s.canvas.height / sheetSize.h, 0, 0);
    try { painter.paint(k, s.ctx, skin, trade, t); } catch (e) { if (!paintFailed) { paintFailed = true; console.error("keyed case: the painter failed on", k, e); } }
    s.ctx.restore();
    s.tex.needsUpdate = true;
  }

  // ---- the keys ----
  const seats = keySeats();
  const size = legendSize(o.keys, o.badge, seats.map((s) => s.w / PX));
  const keys: KeyState[] = o.keys.slice(0, seats.length).map((key, i) => {
    const seat = seats[i]!;
    const legend = surface(2, 2, false);
    const under: KeyGround | null = key.tone === "livery" ? liveryGround(o.frame) : null;
    const fill = paintLegend(legend.canvas, seat.w / PX, seat.h / PX, key, size, o.badge, under);
    legend.tex.needsUpdate = true;
    const chin = seat.place === "chin";
    // a chin key is moulded lacquer (livery) or porcelain with a satin face against the body's gloss, so the same light
    // reads two materials; its round-over still carries a soft line of the lamp. The screen's keys
    // are lit acrylic, glossier. The skirt is the geometry's darker vertex colour. Sheen is on from the start (black), so
    // a pointer's cool rim light never recompiles the material.
    const m = new MeshPhysicalMaterial({
      map: legend.tex, vertexColors: true, roughness: chin ? 0.46 : 0.24, metalness: 0, clearcoat: chin ? 0.35 : 1, clearcoatRoughness: chin ? 0.3 : 0.05,
      emissive: 0xffffff, emissiveMap: legend.tex, emissiveIntensity: 0, sheen: 1, sheenColor: 0x000000, sheenRoughness: 0.32,
    });
    if (chin) m.color.setScalar(shadeOf(key.tone).rest);
    const mesh = new Mesh(geo.cap(seat), m); mesh.castShadow = true; mesh.receiveShadow = true;
    const ground = chin ? Z.front : BED_TOP;
    const rest = chin ? Z.front + CHIN_PROUD - CAP.thick / 2 : BED_TOP + CAP.thick / 2;
    mesh.position.set(seat.cx, seat.cy, rest);
    // the foot's dark: a key nearly flush leaves a little of it, and it deepens as the key comes up
    const shade = seatMat.clone(); shade.opacity = SHADOW_REST * (reduced ? 1 : SHADOW_SUNK);
    const seatShadow = new Mesh(geo.seat(seat), shade); seatShadow.position.set(seat.cx, seat.cy, ground + 0.0003); seatShadow.renderOrder = 1;
    body.add(mesh, seatShadow);
    // a key waits RISE.from under its place, in its socket, and comes up (the opening); with reduced motion it is up
    const sunk = reduced ? 0 : -RISE.from;
    return {
      key, seat, mesh, mat: m, shade, shadow: seatShadow, legend, under, rest, travel: chin ? TRAVEL.chin : TRAVEL.screen,
      rise: new KeySpring(sunk, 0.8, 0.5), press: new KeySpring(0, 1, 0.1), lift: new KeySpring(0, 1, 0.16), risen: reduced,
      riseAt: reduced ? -Infinity : Infinity, seen: reduced ? 1 : 0,
      down: false, hover: false, focused: false, flashT0: -10, tone: new Color().setStyle(fill), laid: "",
    };
  });

  // ---- the clock ----
  let clock = 0, last = 0, raf = 0, phase: "boot" | "opening" | "live" = "boot", openedAt = 0, activeUntil = 0;
  /** the context is gone (a phone under memory pressure, a tab in the background): nothing is drawn and no link is laid
   *  until it comes back; the page shows the flat case meanwhile */
  let lost = false;
  /** frames still to draw unseen before the opening shows */
  let warm = 0;
  /** the glass's reflection of the studio at rest (the theme sets it); the opening's turn holds it lower (OPEN_GLASS) */
  let glassEnv = 1;
  /** the studio's light on the body at rest (the theme sets it); the turn holds it lower too (OPEN_BODY) */
  let bodyEnv = 1;
  const replay = { t0: 0, on: false, chart: -1, figures: -1 };
  const DUR = painter.duration(trade);
  /** a replay plays the trade, holds the finished case, then plays it again */
  const HOLD = 6.5;
  const rateOf = (k: Inner) => painter.rate?.(k) ?? (k === "chart" ? 30 : k === "figures" ? 10 : 0);
  const flashes: { t0: number; dur: number; peak: number }[] = [];
  /** the light's shape in time: quick up, long tail (stack.ts) */
  const flash = (p: number) => (p < 0.18 ? easeOut(p / 0.18) : 1 - easeInOut((p - 0.18) / 0.82));
  function beam(tint: Color, t0: number, dur: number, peak: number, wake: boolean, white = 0.72) {
    glow.tint.value.copy(tint).lerp(WHITE, white);
    sendBeam(glow, t0, dur, peak, wake);
  }
  /** following an open position (`live`): the replay is not started again */
  let following = false;
  /** `from`: where in the trade it starts (the opening: its entry, never the finished case run back) */
  function startReplay(from = 0) { replay.t0 = clock - from; replay.on = true; replay.chart = replay.figures = -1; }

  // ---- presses: on pointer-down, never on click; a release springs back with a hair of rebound ----
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  function pressDown(k: KeyState) {
    if (k.down) return;
    k.down = true; k.press.tune(1, 0.1); k.press.target = 1;
    if (k.seat.place === "screen") {
      // the event: the key's own light, a beam in its colour across the glass, the ledge answering
      k.flashT0 = clock;
      beam(k.tone, clock, 1.1, 1, false, 0.3);
      flashes.push({ t0: clock, dur: 0.7, peak: 0.8 });
    }
    wake(1.2);
  }
  function pressUp(k: KeyState) {
    if (!k.down) return;
    k.down = false; k.press.tune(reduced ? 1 : 0.9, 0.14); k.press.target = 0;
    wake(0.8);
  }
  const offs: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(type, fn as EventListener); offs.push(() => el.removeEventListener(type, fn as EventListener));
  };
  for (const k of keys) {
    const a = k.key.link;
    on(a, "pointerdown", (e) => { if (e.isPrimary && (e.pointerType !== "mouse" || e.button === 0)) pressDown(k); });
    on(a, "pointerup", () => pressUp(k));
    on(a, "pointercancel", () => pressUp(k));
    on(a, "pointerleave", () => { pressUp(k); k.hover = false; wake(0.5); });
    on(a, "pointerenter", (e) => { if (fine.matches && e.pointerType === "mouse") { k.hover = true; wake(0.5); } });
    on(a, "keydown", (e) => { if (e.key === "Enter") { pressDown(k); setTimeout(() => pressUp(k), 120); } });
    // `focused` is keyboard focus only (so a mouse click never leaves a key raised until something else takes focus)
    on(a, "focus", () => { k.focused = a.matches(":focus-visible"); wake(0.5); });
    on(a, "blur", () => { k.focused = false; wake(0.5); });
    a.addEventListener("dragstart", (e) => e.preventDefault());
  }
  const held = o.hold != null ? keys[o.hold] : undefined;

  // ---- the pointer leans the case (fine pointers only; the hero's own springs) ----
  const yaw = new Spring(0, 0, 90, 17), pitch = new Spring(0, 0, 90, 17);
  on(o.stage, "pointermove", (e) => {
    if (reduced || !fine.matches || e.pointerType !== "mouse") return;
    const r = o.stage.getBoundingClientRect();
    yaw.target = (clamp01((e.clientX - r.left) / r.width) - 0.5) * 0.16;
    pitch.target = (clamp01((e.clientY - r.top) / r.height) - 0.5) * 0.09;
    wake();
  });
  on(o.stage, "pointerleave", () => { yaw.target = 0; pitch.target = 0; wake(); });
  canvas.style.touchAction = "pan-y";

  // ---- the view: the case at rest fitted into the canvas, with room for the lean ----
  let cw = 0, ch = 0, caseCss = 0;
  const base = { x: 0, y: 0 };
  const m4 = new Matrix4(), v3 = new Vector3(), e3 = new Euler();
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    cw = w; ch = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // on a phone the case takes nearly all the width: its keys' press areas are what that width buys
    const narrow = w < 520, maxW = w * (narrow ? 0.97 : 0.9), maxH = h * (narrow ? 0.95 : 0.92);
    m4.makeRotationFromEuler(e3.set(restPose.pitch, restPose.yaw, 0, "XYZ"));
    base.x = 0; base.y = 0;
    const top = sy(0) + RIM, bottom = sy(KH) - RIM;
    for (let pass = 0; pass < 5; pass++) {
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        v3.set((k & 1 ? 1 : -1) * (W / 2 + RIM), k & 2 ? top : bottom, (k & 4 ? 1 : -1) * (T / 2 + 0.02)).applyMatrix4(m4);
        v3.x += base.x; v3.y += base.y;
        v3.project(camera);
        const px = (v3.x * 0.5 + 0.5) * w, py = (-v3.y * 0.5 + 0.5) * h;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const over = Math.max((x1 - x0) / maxW, (y1 - y0) / maxH);
      caseCss = (x1 - x0) / over;
      camera.position.z *= lerp(1, over, 0.9);
      const upp = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / h;
      base.x -= ((x0 + x1) / 2 - w / 2) * upp; base.y += ((y0 + y1) / 2 - h / 2) * upp;
    }
    camera.updateProjectionMatrix();
    liveScale(caseCss * renderer.getPixelRatio());
    wake();
  }
  /** the replaying sheets at the size the case is drawn at (the hero's rule: its device width x 1.3, at most the painter's
   *  own size): a 1440 desktop at 1x sends a third of the pixels it did, a phone at 3x keeps them all */
  function liveScale(casePx: number) {
    const kp = Math.min(1, Math.max(0.4, (casePx * 1.3) / CASE.w));
    const w = Math.round(sheetSize.w * kp), h = Math.round(sheetSize.h * kp);
    for (const k of ["chart", "figures"] as const) {
      const s = surf[k];
      if (Math.abs(s.canvas.width - w) < sheetSize.w * 0.06) continue;
      s.tex.dispose(); s.canvas.width = w; s.canvas.height = h; s.ctx.imageSmoothingQuality = "high";
      paintSheet(k, sheetT[k]);
    }
  }

  // ---- the links: each laid over its key's outline as drawn this frame, clipped to it ----
  const pt = new Vector3();
  function project(x: number, y: number, z: number) {
    pt.set(x, y, z).applyMatrix4(body.matrixWorld).project(camera);
    return [(pt.x * 0.5 + 0.5) * cw, (-pt.y * 0.5 + 0.5) * ch] as const;
  }
  /** a key's press area: its tab carried along its own slant by `up` over it and `down` under it, and out by padX */
  const pressArea = (k: KeyState, padX: number, up: number, down: number, z: number) => {
    const [tl, tr, br, bl] = slantCorners(k.seat.cx, k.seat.cy, k.seat.w, k.seat.h);
    const u = up * PX, d = down * PX, x = padX * PX;
    return ([[tl![0] - x + u * CUT, tl![1] + u], [tr![0] + x + u * CUT, tr![1] + u], [br![0] + x - d * CUT, br![1] - d], [bl![0] - x - d * CUT, bl![1] - d]] as const).map(([px, py]) => project(px, py, z));
  };
  const zOf = (k: KeyState) => k.mesh.position.z + CAP.thick / 2;
  function layLinks() {
    body.updateWorldMatrix(true, false);
    let ring: string | null = null;
    for (const k of keys) {
      const [up, down] = HIT.rows[k.seat.row];
      const pts = pressArea(k, HIT.x, up, down, zOf(k));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const r = (v: number) => Math.round(v * 10) / 10;
      const laid = `${r(x0)} ${r(y0)} ${r(x1 - x0)} ${r(y1 - y0)}|${pts.map(([x, y]) => `${r(x - x0)}px ${r(y - y0)}px`).join(",")}`;
      if (laid !== k.laid) {
        k.laid = laid;
        const s = k.key.link.style;
        s.transform = `translate(${r(x0)}px, ${r(y0)}px)`; s.width = `${r(x1 - x0)}px`; s.height = `${r(y1 - y0)}px`;
        // what answers a tap is the row's whole band (a clip clips hit-testing too, and the slanted
        // ends cut a chin key's press area short on a phone): the area's own top and foot (the row's lines as the case
        // leans, so the rows above and under meet it on one line and never overlap), its sides upright through the middles
        // of its slanted ends, so the two keys of a row meet on the gutter's middle line. The slant stays the focus ring's.
        const [tl, tr, br, bl] = pts as [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
        const xl = (tl[0] + bl[0]) / 2, xr = (tr[0] + br[0]) / 2;
        const yOn = (a: readonly [number, number], b: readonly [number, number], x: number) => a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
        const band = [[xl, yOn(tl, tr, xl)], [xr, yOn(tl, tr, xr)], [xr, yOn(bl, br, xr)], [xl, yOn(bl, br, xl)]] as const;
        s.clipPath = `polygon(${band.map(([x, y]) => `${r(x - x0)}px ${r(y - y0)}px`).join(", ")})`;
        // dev only: the slanted outline, for the render probes that find a key's face from it
        if (import.meta.env.DEV) k.key.link.dataset.quad = pts.map(([x, y]) => `${r(x - x0)}px ${r(y - y0)}px`).join(", ");
      }
      if (k.focused && k.key.link.matches(":focus-visible")) ring = ringPath(k);
    }
    if (o.focus) {
      const d = ring ?? "";
      if (o.focus.outer.getAttribute("d") !== d) {
        const [outer, inner] = d ? d.split("|") : ["", ""];
        o.focus.outer.setAttribute("d", outer ?? ""); o.focus.inner.setAttribute("d", inner ?? "");
      }
    }
  }
  /** the focus ring: two outlines of the key's own slant and its own round-over, a little outside the keycap, white
   *  outside, ink inside (a sharp parallelogram reads as a debug box) */
  function ringPath(k: KeyState): string {
    const z = zOf(k), path = (pts: (readonly [number, number])[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
    const a = grown(k.seat.w, k.seat.h, 9 * PX), b = grown(k.seat.w, k.seat.h, 5 * PX);
    const pa = roundedSlant(k.seat.cx, k.seat.cy, a.w, a.h, CAP.r + 9 * PX).map(([x, y]) => project(x, y, z));
    const pb = roundedSlant(k.seat.cx, k.seat.cy, b.w, b.h, CAP.r + 5 * PX).map(([x, y]) => project(x, y, z));
    return `${path(pa)}|${path(pb)}`;
  }

  // ---- one frame ----
  function update(dt: number) {
    let oy = 0, op = 0;
    if (phase === "opening") {
      // held at its start pose while the canvas fades in, then it turns in; the keys rise once the light has crossed
      // the turn starts from rest: it is already on screen, held, so it moves in and out of its motion (ease-in-out, the
      // usual rule for movement on screen); a drawer curve leaves the hold at full speed, a strong in-out creeps, whips
      // and stops hard: the sine in-out, one even move
      const t = clock - openedAt, p = 1 - easeTurn(span(clock, openedAt + OPEN.hold, OPEN.turn));
      oy = OPEN.yaw * p; op = OPEN.pitch * p;
      // the glass catches the studio's panel as it turns through it: held low while it turns, full once it faces front
      glassMat.envMapIntensity = glassEnv * lerp(OPEN_GLASS, 1, (1 - p) ** 2);
      scene.environmentIntensity = bodyEnv * lerp(OPEN_BODY, 1, (1 - p) ** 2);
      // the trade plays forward from its entry while the case turns in (never the finished figure snapping back and
      // running its chart backwards to empty in front of the viewer)
      if (!replay.on) startReplay(REPLAY_ENTRY);
      keys.forEach((k, i) => { if (!k.risen && t >= OPEN.rise + i * OPEN.step) { k.risen = true; k.riseAt = clock; } });
      if (t > Math.max(OPEN.hold + OPEN.turn, OPEN.rise + keys.length * OPEN.step + RISE.dur) + 0.3) { phase = "live"; glassMat.envMapIntensity = glassEnv; scene.environmentIntensity = bodyEnv; resolveShown(); }
    }
    yaw.step(dt); pitch.step(dt);
    const breath = reduced ? 0 : 1;
    rig.rotation.set(restPose.pitch + op + pitch.x + Math.sin(clock * 0.53) * 0.004 * breath, restPose.yaw + oy + yaw.x + Math.sin(clock * 0.37) * 0.008 * breath, 0);
    rig.position.set(base.x, base.y + Math.sin(clock * 0.9) * 0.004 * breath, 0);

    // the keys: rise, lift, travel
    let burst = 0;
    for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]!, p = (clock - f.t0) / f.dur; if (p >= 1) flashes.splice(i, 1); else if (p > 0) burst += f.peak * flash(p); }
    for (const k of keys) {
      if (k.seen < 1 && k.riseAt <= clock) {
        // the rise: timed, not sprung, so it reads the same at any frame rate and ends exactly when it says
        const e = easeOutQuint(clamp01((clock - k.riseAt) / RISE.dur));
        k.rise.x = k.rise.target = -RISE.from * (1 - e); k.rise.v = 0; k.seen = e;
      } else k.rise.step(dt);
      k.press.step(dt);
      if (held === k && !k.down) pressDown(k);
      k.lift.target = (k.hover || k.focused) && !k.down ? 1 : 0; k.lift.step(dt);
      k.mesh.position.z = k.rest + k.rise.x + k.lift.x * TRAVEL.lift - k.press.x * k.travel;
      // a press is seen from the front, not only felt in depth. A chin key sunk into the body gets less of the studio's
      // light (its face and its glaze go deeper); a screen key is lit acrylic, so it keeps its own light while it is held
      // (its flash on top). A pointer over a key brightens its glaze and brings up a cool line on its round-over.
      const p = clamp01(k.press.x), l = clamp01(k.lift.x), screen = k.seat.place === "screen";
      // a lifted key's foot shadow deepens and spreads; a pressed one's tightens
      k.shade.opacity = lerp(SHADOW_SUNK, 1, k.seen) * (SHADOW_REST + (1 - SHADOW_REST) * l) * (1 - 0.25 * p);
      k.shadow.scale.setScalar(1 + 0.05 * l - 0.02 * p);
      k.mat.sheenColor.copy(RIM_LIGHT).multiplyScalar(screen ? 0 : l * (1 - p));
      if (screen) {
        // lit acrylic: held, it glows in its own colour; its flash rides on top
        const fp = (clock - k.flashT0) / 0.75;
        k.mat.color.setScalar(1 - 0.1 * p);
        k.mat.emissiveIntensity = Math.max(fp > 0 && fp < 1 ? 0.62 * flash(fp) : 0, 0.48 * p) + 0.1 * l;
        k.mat.envMapIntensity = 1 + 0.6 * l;
      } else {
        const sh = shadeOf(k.key.tone);
        const press = k.key.tone === "porcelain" ? SHADE.porcelain : SHADE;
        k.mat.color.setScalar((sh.rest + sh.hover * l) * (1 - press.press * p));
        k.mat.emissiveIntensity = SHADE.glow * l * (1 - p);
        k.mat.envMapIntensity = (1 + 0.6 * l) * (1 - press.env * p);
      }
    }
    ledge.color.copy(SEAT_INK[theme]).lerp(light, Math.min(1, 0.24 + burst));
    wall.color.copy(WALL_INK).lerp(light, Math.min(0.4, 0.05 + burst * 0.24));
    coat.emissiveIntensity = Math.min(0.5, burst * 0.3);

    // the glass: the beam where the clock puts it
    runBeam(glow, clock);
    if (!reduced && replay.on) {
      const t = clock - replay.t0;
      if (t > DUR) resolveLanded();
      // the chart and the figures from one sample of the trade, at the chart's rate: the tag riding the line and NOW
      // always name the same price (at separate rates the tag disagrees with NOW while the figures run at 10 a second)
      const rate = Math.min(REPLAY_FPS, Math.max(rateOf("chart"), rateOf("figures")));
      if (t <= DUR + 0.2 && rate > 0 && clock - replay.chart >= 1 / rate - 0.004) { replay.chart = replay.figures = clock; paintSheet("chart", t); paintSheet("figures", t); }
      // an open position is followed, never replayed again: the replay that is running lands, then the case holds the present
      if (following && t > DUR + 0.2) replay.on = false;
      else if (t > DUR + HOLD && phase === "live") { startReplay(); beam(light, clock, 1.3, PASS.peak, false, PASS.white); }
    }
  }
  /** the pose of everything that throws the lamp's shadow, last time it was drawn: the case's turn and each key's place.
   *  The rig's drift is left out (the lamp is directional: the case moving whole keeps its own shadow); the idle sway
   *  redraws it once it has turned 0.06 degree, about twice a second, and a key at once (1e-4, a tenth of its travel) */
  const pose: number[] = [];
  const TURN_EPS = 0.001, KEY_EPS = 1e-4;
  function shadowDirty() {
    const now = [rig.rotation.x, rig.rotation.y];
    for (const k of keys) now.push(k.mesh.position.z);
    let moved = now.length !== pose.length;
    for (let i = 0; !moved && i < now.length; i++) moved = Math.abs(now[i]! - pose[i]!) > (i < 2 ? TURN_EPS : KEY_EPS);
    if (moved) { pose.length = 0; pose.push(...now); renderer.shadowMap.needsUpdate = true; }
  }
  function frame(now: number) {
    raf = 0;
    if (warm > 0) {
      // out of sight: the opening's first frames drawn and kept unseen, so the GPU's first use of them (the sheets'
      // uploads, the shadows) is paid before the case shows (otherwise a faint ghost of the case holds 0.3 s, then jumps
      // to full and stands still 0.2 s; the first two frames after the reveal take 150 and 300 ms)
      update(0); shadowDirty(); renderer.render(scene, camera); last = now;
      if (--warm === 0) { canvas.dataset.state = "shown"; openedAt = clock; replay.t0 = clock - REPLAY_ENTRY; }
      if (running()) raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    clock += dt;
    update(dt);
    shadowDirty();
    renderer.render(scene, camera);
    layLinks();
    if (running()) raf = requestAnimationFrame(frame);
  }
  let inView = true;
  const settling = () => keys.some((k) => !k.rise.resting || !k.press.resting || !k.lift.resting || k.down) || !yaw.resting || !pitch.resting || glow.live;
  const running = () => !lost && inView && !document.hidden && phase !== "boot" && (!reduced || clock < activeUntil || settling());
  function wake(seconds = 0.4) {
    activeUntil = Math.max(activeUntil, clock + seconds);
    if (!raf && running()) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  const onVis = () => wake();
  document.addEventListener("visibilitychange", onVis);
  const io = new IntersectionObserver((es) => { inView = es[es.length - 1]!.isIntersecting; wake(); }, { rootMargin: "80px" });
  io.observe(canvas);
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  // ---- a lost context (without a handler a phone's case goes blank with its links still live) ----
  // three keeps the scene and asks for the context back (its own listener prevents the default); every texture is drawn
  // from a canvas this case still holds, so the next frame after a restore uploads them again
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    for (const k of keys) { k.laid = ""; if (k.down) { k.down = false; k.press.target = 0; } }
    if (o.focus) { o.focus.outer.setAttribute("d", ""); o.focus.inner.setAttribute("d", ""); }
    o.onLost?.(true);
  };
  const onRestored = () => {
    lost = false;
    // the studio's light was baked into render targets the lost context took with it: the restored case comes back a third
    // darker (porcelain 151 against 235) until it is baked again
    studio.rebake(); applyTheme();
    pose.length = 0; renderer.shadowMap.needsUpdate = true;
    print.tex.needsUpdate = true;
    for (const s of SHEETS) surf[s].tex.needsUpdate = true;
    for (const k of keys) { k.legend.tex.needsUpdate = true; k.laid = ""; }
    o.onLost?.(false);
    wake(1);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  offs.push(() => { canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onRestored); });

  function applyTheme() {
    scene.environment = studio.env[theme];
    const [e, k] = studio.level[theme];
    bodyEnv = e; scene.environmentIntensity = e * (phase === "live" ? 1 : OPEN_BODY); studio.key.intensity = k;
    glassEnv = theme === "light" ? 0.5 : 1;
    glassMat.envMapIntensity = glassEnv * (phase === "live" ? 1 : OPEN_GLASS);
  }

  // ---- boot: paint everything, compile and upload out of sight; the page opens it ----
  let resolveShown!: () => void;
  const shown = new Promise<void>((r) => { resolveShown = r; });
  let resolveLanded!: () => void;
  const landed = new Promise<void>((r) => { resolveLanded = r; });
  let dead = false, opened = false;
  applyTheme();
  fit();
  const built = (async () => {
    for (const k of SHEETS) paintSheet(k, reduced ? DUR : REPLAY_ENTRY);
    await renderer.compileAsync(scene, camera).catch(() => undefined);
    if (dead) return;
    renderer.initTexture(print.tex);
    for (const k of SHEETS) renderer.initTexture(surf[k].tex);
    for (const k of keys) renderer.initTexture(k.legend.tex);
    // one frame drawn in the opening's start pose, out of sight, so the reveal's first frame costs nothing and shows only
    // what the opening starts from (never the finished case, its display lit and its keys up, fading in before the first
    // opening frame cuts to the start): the case turned, its display
    // on at the replay's start, the keys nearly flush in their sockets
    if (!reduced) {
      for (const k of keys) { k.mesh.position.z = k.rest + k.rise.x; k.shade.opacity = SHADOW_REST * SHADOW_SUNK; }
      rig.rotation.set(restPose.pitch + OPEN.pitch, restPose.yaw + OPEN.yaw, 0);
    } else rig.rotation.set(restPose.pitch, restPose.yaw, 0);
    rig.position.set(base.x, base.y, 0);
    shadowDirty();
    renderer.render(scene, camera);
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
  })();
  function open() {
    if (dead || opened) return;
    opened = true;
    // a case out of view is ready once it is built: its opening plays when it comes into view
    if (!inView) resolveShown();
    if (reduced) {
      canvas.dataset.state = "shown";
      phase = "live"; applyTheme(); resolveShown(); resolveLanded();
    } else {
      // shown once its first frames are drawn (frame(), WARM)
      phase = "opening"; openedAt = clock; warm = WARM;
    }
    wake(3);
  }

  return {
    setTheme(t) { if (t === theme) return; theme = t; applyTheme(); wake(); },
    built,
    open,
    relabel(action, word, mark) {
      const k = keys.find((x) => x.key.action === action);
      if (!k) return;
      paintLegend(k.legend.canvas, k.seat.w / PX, k.seat.h / PX, word === null ? k.key : { ...k.key, word, ...(mark ? { mark } : {}) }, size, o.badge, k.under);
      k.legend.tex.needsUpdate = true;
      wake(0.3);
    },
    shown,
    landed,
    live(n) {
      // the trade is the present: its last price joins the path, the figures read the mark, the header says LIVE
      const tr = trade as CaseTrade, first = !following;
      following = true;
      tr.live = true;
      tr.now = n.now; tr.pnlUsd = n.pnlUsd; tr.pnlPct = n.pnlPct; tr.sizeUsd = n.sizeUsd;
      for (const p of n.path ?? []) { const l = tr.series[tr.series.length - 1]; if (!l || p[0] > l[0]) tr.series.push(p); }
      const last = tr.series[tr.series.length - 1];
      if (!last || n.at > last[0]) tr.series.push([n.at, n.now]);
      retrace(tr);
      if (first) paintSheet("header", done);
      // while the opening replay still runs it lands on these figures by itself; after it, the present is painted now
      if (!replay.on || clock - replay.t0 > DUR) { paintSheet("chart", done); paintSheet("figures", done); }
      wake(0.3);
    },
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      for (const f of offs) f();
      print.tex.dispose(); coat.dispose(); back.dispose(); ledge.dispose(); wall.dispose(); floorMat.dispose(); bedMat.dispose(); bedWall.dispose(); footMat.dispose(); seatMat.dispose(); glassMat.dispose();
      for (const k of SHEETS) { surf[k].tex.dispose(); mat[k].dispose(); }
      for (const k of keys) { k.legend.tex.dispose(); k.mat.dispose(); k.shade.dispose(); }
      geo.dispose(); studio.dispose(); renderer.dispose();
    },
  };
}

