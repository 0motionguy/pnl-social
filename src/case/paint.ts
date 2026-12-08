// THE FACES of the case stack: what each layer of a case shows.
//
// The CASE is PNL's own: each skin's frame is rendered from the PNL case kit
// (public/case/frames/<skin>.webp, the window cut clear) and only the chin's words are set here, per trade.
// The INSIDE is made here, from one real trade per case (src/case/trades.json); nothing in
// it is copied from a card. It is built for the size the object shows it at (a case about 480 css px tall, so one
// unit here is about 0.36 css px): few parts, large type, no label under 24 units.
//
// Four sheets of glass, back to front:
//   screen   the dark bed: the price scale on the right, a faint time grid
//   header   who and what: the face, the handle, the place on the board, the coin and the side
//   chart    the trade, replayed: the real price path drawn by a pen, the entry it is measured against, the trader's
//            own fills, the levels the position passed (+100 % on the margin, 2X on the cap), the price riding the
//            right edge, the live point
//   figures  what it made: the figure counting with the price, the return, size / entry / now
//
// Every number is a field of the trade or arithmetic on it: a position's profit at a price p is
// pnlUsd x (p - entry) / (now - entry), exact at the read (p = now) and linear in p for a position of that size.
import { CASE, type CasePainter, type CasePainterExtras, type CaseTrade, type Layer, type Skin, type Trade } from "./contract";
import { CASE_LOOKS, type CaseLook } from "./paint-looks";

type C2 = CanvasRenderingContext2D;

/** the case front and the screen in it, in the kit's own units */
const FW = CASE.w, FH = CASE.h;
const SW = CASE.w - 2 * CASE.bezel, SH = CASE.h - CASE.bezel - CASE.chin;

// ---- the inside's inks (the kit's: tokens.json `ink`), and two of ours ----
const FG = "#F3F4FA", DIM = "#8A8DA6", BED = "#090A0F", INK_ON_TONE = "#06090B";
/** a loss: a red picked to stay apart from the kit's greens for a red-green colour-blind reader (measured); the line
 * under water is also thinner and has no light, so colour is never alone */
const DN = "#E5484D";
/** the live point: the kit's own warm dot on the green line (never green on green) */
const NOW = "#FF5A45";

// ---- the layout of the screen (980 x 1124) ----
const PAD = 44, RIGHT = SW - PAD;
/** the plot: the pen runs x0 → x1; the right gutter holds the scale and the riding price */
const PLOT = { x0: PAD, x1: 770, y0: 236, y1: 660 } as const;
/** the band the finished line and its light are kept in */
const ZONE = { y: 186, h: 524 } as const;
const FIG = { top: 716, max: 184, rowY: 902, rule: 984, cellsY: 1002 } as const;
/** the header's block: the handle and the coin on one line, their tabs on the next; the face and the coin's tile
 * stand as tall as both */
const HEAD = { top: 44, name: 64, coin: 58, tabY: 110, tabH: 46 } as const;
/** the riding price's chip: its height, and where its top sits for a pen at height y (kept inside the band) */
const CHIP_H = 50;
const chipY = (penY: number) => Math.min(ZONE.y + ZONE.h - CHIP_H, Math.max(ZONE.y, penY - CHIP_H / 2));

// ---- the replay's clock (seconds) ----
/** A case arrives showing its finished trade; the clock runs back to the entry, the pen rides the path, the figure
 * lands, the live point beats. PULSE divides DUR - LAND so a still painted at DUR shows the ring at rest. */
const DUR = 6.4, REWIND = 0.55, LAND = 5.3, PULSE = 1.1;
/** where the replay leaves the finished trade and starts from the entry (the keyed case's opening starts here, keyed.ts) */
export const REPLAY_ENTRY = REWIND;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (p: number) => p * p * (3 - 2 * p);
const outCubic = (p: number) => 1 - Math.pow(1 - p, 3);
/** a pop that overshoots a little and settles (a spring's first swing), for a thing that arrives with the pen */
const outBack = (p: number) => { const q = p - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; };
/** How far along its path the pen is at t seconds: 1 before the replay (the finished trade), back to 0, then the ride. */
function penAt(t: number): number {
  if (t <= 0) return 1;
  if (t < REWIND) return 1 - smooth(t / REWIND);
  if (t < LAND) { const p = (t - REWIND) / (LAND - REWIND); return 0.4 * p + 0.6 * smooth(p); }
  return 1;
}

// ---- type: the kit's three faces, under names of their own so nothing on the page is shadowed ----
const DISP = '"PNL Case Display", "Anton", sans-serif';
const LAB = '"PNL Case Label", "Hanken Grotesk", sans-serif';
const TXT = '"PNL Case Text", "Hanken Grotesk", sans-serif';
/** Anton caps, the kit's display: tracking .005em */
const disp = (c: C2, size: number) => { c.font = `400 ${size}px ${DISP}`; c.letterSpacing = `${(size * 0.005).toFixed(2)}px`; };
/** the kit's label: Hanken Grotesk 800 italic, caps, tracked */
const lab = (c: C2, size: number, em = 0.1) => { c.font = `italic 800 ${size}px ${LAB}`; c.letterSpacing = `${(size * em).toFixed(2)}px`; };
const txt = (c: C2, size: number) => { c.font = `700 ${size}px ${TXT}`; c.letterSpacing = "0px"; };
/** a run's width as it is seen: without the tracking after its last letter */
const wide = (c: C2, s: string) => c.measureText(s).width - (parseFloat(c.letterSpacing) || 0);
const capH = (c: C2) => c.measureText("H").actualBoundingBoxAscent;
/** Draws s with its left (or right) edge at x and its baseline at y; returns its width. */
function say(c: C2, s: string, x: number, y: number, align: "left" | "right" | "center" = "left"): number {
  const w = wide(c, s);
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  c.fillText(s, align === "left" ? x : align === "right" ? x - w : x - w / 2, y);
  return w;
}
/** The largest Anton size up to max at which s fits box. */
function fitDisp(c: C2, s: string, max: number, box: number): number {
  disp(c, max);
  const w = wide(c, s);
  return w <= box ? max : Math.max(12, Math.floor((max * box) / w));
}

// ---- colour ----
function rgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const fade = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

// ---- shapes ----
const rr = (c: C2, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
/** the kit's slanted tab: polygon(cut 0, 100% 0, 100% - cut 100%, 0 100%) */
function slant(c: C2, x: number, y: number, w: number, h: number) {
  const cut = h * 0.29;
  c.beginPath(); c.moveTo(x + cut, y); c.lineTo(x + w, y); c.lineTo(x + w - cut, y + h); c.lineTo(x, y + h); c.closePath();
}
/** A tab with a word on it; x is its left edge (or its right, with align "right"). Returns its width. */
function tab(c: C2, x: number, y: number, h: number, word: string, fill: string, ink: string, align: "left" | "right" = "left"): number {
  lab(c, Math.round(h * 0.57));
  const tw = wide(c, word), w = Math.round(tw + h * 1.06), x0 = align === "left" ? x : x - w;
  slant(c, x0, y, w, h); c.fillStyle = fill; c.fill();
  c.fillStyle = ink; say(c, word, x0 + (w - tw) / 2, y + (h + capH(c)) / 2);
  return w;
}

// ---- figures as words ----
const group = (n: number, dp = 0) => n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
/** dollars, short: $2.17M, $177.5K, $5,596 */
function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `$${(a / 1e3).toFixed(1)}K`;
  return `$${group(Math.round(a))}`;
}
/** a price, at the precision a trader reads it at */
function price(v: number): string {
  const a = Math.abs(v);
  if (a >= 10000) return `$${group(Math.round(a))}`;
  if (a >= 1) return `$${group(a, 2)}`;
  return `$${a.toPrecision(4)}`;
}
/** a level of this trade's own scale: a perp's is its price, a meme's is its market cap */
const level = (t: Trade, v: number) => (t.board === "perps" ? price(v) : compact(v));
/** the profit figure: whole dollars (never rounded up) or with its cents. Which is decided once per trade, by
 * its own figure (whole from $10,000), so the figure keeps one form while it counts. */
function profit(v: number, whole: boolean): string {
  const a = Math.abs(v), s = v < 0 ? "-" : "+";
  return whole ? `${s}$${group(Math.floor(a))}` : `${s}$${group(a, 2)}`;
}
/** the day of the read, in UTC+8, as the kit dates a card: 3 DEC */
function day(at: string): string {
  const d = new Date(Date.parse(at) + 8 * 3600e3);
  return `${d.getUTCDate()} ${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][d.getUTCMonth()]!}`;
}
function scaleWord(v: number, step: number): string {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(step >= 1e6 ? 0 : step >= 1e5 ? 1 : 2)}M`;
  if (v >= 1e4 && step >= 100) return `$${(v / 1e3).toFixed(step >= 1000 ? 0 : 1)}K`;
  return `$${group(v, Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9))))}`;
}

// ---- the path: the real reads, as a pen draws them ----
type Geo = {
  /** the points the line passes through (every one a real read), in screen units, with the slope at each */
  xs: number[]; ys: number[]; ms: number[];
  lo: number; hi: number;
  /** the entry's height, or null when the entry lies outside what the path covers */
  entryY: number | null;
  /** when it is outside: above the plot or below it */
  entryAbove: boolean;
  /** a gain lies above the entry (a long, a buy) */
  gainUp: boolean;
  /** the whole path lies on the gain's side of the entry (only read when entryY is null) */
  allGain: boolean;
  /** the largest the figure gets on the way, as a multiple of its final size (1 or more) */
  peak: number;
  /** where the entry's name sits on its level: the first stretch the path leaves clear (found on first paint) */
  entryX?: number;
  fills: { x: number; y: number; buy: boolean }[];
  passed: { x: number; y: number; word: string }[];
  scale: { y: number; word: string }[];
};

/** Largest-triangle-three-buckets: a long path down to n points, each one of its own reads, its shape kept. */
function thin(s: [number, number][], n: number): [number, number][] {
  if (s.length <= n) return s;
  const out: [number, number][] = [s[0]!], every = (s.length - 2) / (n - 2);
  let a = 0;
  for (let i = 0; i < n - 2; i++) {
    const r0 = Math.floor((i + 1) * every) + 1, r1 = Math.min(s.length, Math.floor((i + 2) * every) + 1);
    let ax = 0, ay = 0;
    for (let j = r0; j < r1; j++) { ax += s[j]![0]; ay += s[j]![1]; }
    const m = Math.max(1, r1 - r0); ax /= m; ay /= m;
    const b0 = Math.floor(i * every) + 1, b1 = Math.floor((i + 1) * every) + 1, pa = s[a]!;
    let best = -1, pick = b0;
    for (let j = b0; j < b1; j++) {
      const p = s[j]!, area = Math.abs((pa[0] - ax) * (p[1] - pa[1]) - (pa[0] - p[0]) * (ay - pa[1]));
      if (area > best) { best = area; pick = j; }
    }
    out.push(s[pick]!); a = pick;
  }
  out.push(s[s.length - 1]!);
  return out;
}
function niceStep(raw: number): number {
  const e = Math.pow(10, Math.floor(Math.log10(raw))), k = raw / e;
  return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * e;
}
/** The segment of the path x lies in. */
function seg(g: Geo, x: number): number {
  let lo = 0, hi = g.xs.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (g.xs[mid]! <= x) lo = mid; else hi = mid - 1; }
  return lo;
}
/** The line's height at x (the curve is a monotone cubic through the reads: it never swings past one). */
function yAt(g: Geo, x: number): number {
  const i = seg(g, x), x0 = g.xs[i]!, x1 = g.xs[i + 1]!, h = x1 - x0 || 1, t = clamp01((x - x0) / h), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * g.ys[i]! + (t3 - 2 * t2 + t) * h * g.ms[i]! + (-2 * t3 + 3 * t2) * g.ys[i + 1]! + (t3 - t2) * h * g.ms[i + 1]!;
}
const priceAtY = (g: Geo, y: number) => g.lo + ((PLOT.y1 - y) / (PLOT.y1 - PLOT.y0)) * (g.hi - g.lo);

const geos = new Map<string, Geo>();
/** The trade moved (live-feed.ts: a new price on its path): its chart is worked out again at the next paint. */
export function retrace(trade: Trade): void {
  geos.delete(trade.id);
  // the line is drawn from that chart: its pictures go with it, or the line stays where the trade was and the live point leaves it
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i]!.key.startsWith(`${trade.id}|`)) lines.splice(i, 1);
}
function geoOf(trade: Trade): Geo {
  const hit = geos.get(trade.id);
  if (hit) return hit;
  const clean: [number, number][] = [];
  for (const p of trade.series) if (Number.isFinite(p[0]) && Number.isFinite(p[1]) && (!clean.length || p[0] > clean[clean.length - 1]![0])) clean.push(p);
  if (clean.length < 2) { const at = Date.parse(trade.at) || 0; clean.length = 0; clean.push([at - 1, trade.entry], [at, trade.now]); }
  const pts = thin(clean, 72), t0 = pts[0]![0], t1 = pts[pts.length - 1]![0];
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  const gainUp = trade.side === "long" || trade.side === "buy";
  const allGain = gainUp ? lo >= trade.entry : hi <= trade.entry;
  // the entry joins the plot when that leaves the path at least 60 % of its height; else it is named at the edge
  const span = hi - lo || Math.abs(hi) * 0.01 || 1;
  const entryIn = trade.entry >= lo - span * 0.66 && trade.entry <= hi + span * 0.66, entryAbove = trade.entry > hi;
  if (entryIn) { lo = Math.min(lo, trade.entry); hi = Math.max(hi, trade.entry); }
  const pad = (hi - lo) * 0.09 || 1; lo -= pad; hi += pad;
  const yOf = (v: number) => PLOT.y1 - ((v - lo) / (hi - lo)) * (PLOT.y1 - PLOT.y0);
  const xOf = (at: number) => PLOT.x0 + ((at - t0) / (t1 - t0 || 1)) * (PLOT.x1 - PLOT.x0);
  const xs = pts.map((p) => xOf(p[0])), ys = pts.map((p) => yOf(p[1])), n = xs.length;
  // the slopes of a monotone cubic (Fritsch-Carlson)
  const d: number[] = [], ms: number[] = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]! || 1));
  ms[0] = d[0]!; ms[n - 1] = d[n - 2]!;
  for (let i = 1; i < n - 1; i++) ms[i] = d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { ms[i] = 0; ms[i + 1] = 0; continue; }
    const a = ms[i]! / d[i]!, b = ms[i + 1]! / d[i]!, s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); ms[i] = k * a * d[i]!; ms[i + 1] = k * b * d[i]!; }
  }
  let peak = 1;
  for (const p of pts) peak = Math.max(peak, Math.abs((p[1] - trade.entry) / (trade.now - trade.entry || 1)));
  const g: Geo = { xs, ys, ms, lo, hi, entryY: entryIn ? yOf(trade.entry) : null, entryAbove, gainUp, allGain, peak, fills: [], passed: [], scale: [] };

  // the trader's own fills inside the path's time, the ones a few units apart told as one
  const marks = ((trade as CaseTrade).marks ?? []).filter((m) => m.at >= t0 && m.at <= t1).map((m) => ({ x: xOf(m.at), usd: m.usd, buy: m.side === "buy" })).sort((a, b) => a.x - b.x);
  const groups: { x: number; usd: number; buy: number; sell: number }[] = [];
  for (const m of marks) {
    const last = groups[groups.length - 1];
    if (last && m.x - last.x < 22) { last.usd += m.usd; if (m.buy) last.buy += m.usd; else last.sell += m.usd; }
    else groups.push({ x: m.x, usd: m.usd, buy: m.buy ? m.usd : 0, sell: m.buy ? 0 : m.usd });
  }
  groups.sort((a, b) => b.usd - a.usd);
  g.fills = groups.slice(0, 8).map((m) => ({ x: m.x, y: yAt(g, m.x), buy: m.buy >= m.sell })).sort((a, b) => a.x - b.x);

  // the levels the position passed on its way: a perp's return on its margin, a meme's multiple of the entry cap
  const dir = gainUp ? 1 : -1, lev = trade.lev;
  const levels = trade.board === "perps" && lev
    ? [25, 50, 100, 150, 200, 300, 500].map((r) => ({ v: trade.entry * (1 + (dir * r) / (100 * lev)), word: `+${r}%` }))
    : [1.5, 2, 3, 5, 10].map((m) => ({ v: trade.entry * m, word: `${m}X` }));
  const passed: Geo["passed"] = [];
  for (const L of levels) {
    for (let i = 1; i < pts.length; i++) {
      const a = (pts[i - 1]![1] - L.v) * dir, b = (pts[i]![1] - L.v) * dir;
      if (a < 0 && b >= 0) { const x = xs[i - 1]! + (xs[i]! - xs[i - 1]!) * (a / (a - b)); passed.push({ x, y: yAt(g, x), word: L.word }); break; }
    }
  }
  // at most two, the furthest ones, with room around each
  for (const p of passed.reverse()) {
    if (g.passed.length >= 2 || p.x < PLOT.x0 + 70 || p.x > PLOT.x1 - 90) continue;
    if (g.passed.some((q) => Math.abs(q.x - p.x) < 130)) continue;
    g.passed.push(p);
  }

  // the scale: three or four round levels
  let step = niceStep((hi - lo) / 3.4);
  for (let guard = 0; guard < 4; guard++) {
    g.scale = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { const y = yOf(v); if (y > PLOT.y0 + 6 && y < PLOT.y1 - 6) g.scale.push({ y, word: scaleWord(v, step) }); }
    if (g.scale.length <= 4) break;
    step = niceStep(step * 1.6);
  }
  geos.set(trade.id, g);
  return g;
}
function trace(c: C2, g: Geo, dy: number) {
  c.beginPath(); c.moveTo(g.xs[0]!, g.ys[0]! + dy);
  for (let i = 0; i < g.xs.length - 1; i++) {
    const h = (g.xs[i + 1]! - g.xs[i]!) / 3;
    c.bezierCurveTo(g.xs[i]! + h, g.ys[i]! + g.ms[i]! * h + dy, g.xs[i + 1]! - h, g.ys[i + 1]! - g.ms[i + 1]! * h + dy, g.xs[i + 1]!, g.ys[i + 1]! + dy);
  }
}

// ---- the finished line and its light, drawn once per trade and then only uncovered by the pen ----
/** two sheets: the stroke itself, and the stroke with its light. The pen uncovers the stroke up to itself and the
 * light only up to a little before itself, so the glow of a move that has not happened yet never shows ahead. */
type Line = { key: string; core: HTMLCanvasElement; bloom: HTMLCanvasElement };
const lines: Line[] = [];
let scratch: HTMLCanvasElement | null = null;
/** the line's sheets kept in memory (a painter made with `memoryLines`): their light is then drawn when the line is
 *  made, at boot, and not when it is first read. On the GPU it was drawn lazily, on the first read, and stalled the
 *  keyed case's opening 318 ms just after it showed (a trace showed one DoEndRasterCHROMIUM, the 38 px glow on 980 x 524) */
let memoryLines = false;
const sheet = () => {
  const cv = document.createElement("canvas"); cv.width = SW; cv.height = ZONE.h;
  cv.getContext("2d", memoryLines ? { willReadFrequently: true } : undefined);
  return cv;
};
function lineOf(trade: Trade, g: Geo, up: string): Line {
  const key = `${trade.id}|${up}`, at = lines.findIndex((l) => l.key === key);
  if (at >= 0) { const [l] = lines.splice(at, 1); lines.unshift(l!); return l!; }
  const made: Line = lines.length >= 4 ? lines.pop()! : { key, core: sheet(), bloom: sheet() };
  made.key = key;
  const work = (scratch ??= sheet()), dy = -ZONE.y;
  const ctxOf = (cv: HTMLCanvasElement) => { const c = cv.getContext("2d")!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.shadowBlur = 0; c.shadowColor = "transparent"; c.clearRect(0, 0, SW, ZONE.h); c.lineJoin = "round"; c.lineCap = "round"; return c; };
  /** keep one side of the entry, feathered over a few units so the two tones meet without a seam */
  const keep = (c: C2, above: boolean) => {
    if (g.entryY == null) return;
    const y = g.entryY + dy, m = c.createLinearGradient(0, y - 7, 0, y + 7);
    m.addColorStop(0, above ? "rgba(0,0,0,1)" : "rgba(0,0,0,0)"); m.addColorStop(1, above ? "rgba(0,0,0,0)" : "rgba(0,0,0,1)");
    c.globalCompositeOperation = "destination-in"; c.fillStyle = m; c.fillRect(0, 0, SW, ZONE.h); c.globalCompositeOperation = "source-over";
  };
  const core = ctxOf(made.core), bloom = ctxOf(made.bloom);
  if (g.entryY != null || !g.allGain) {
    // under water: the plain line, thinner, no light
    const c = ctxOf(work);
    trace(c, g, dy); c.strokeStyle = DN; c.lineWidth = 6.5; c.stroke();
    keep(c, !g.gainUp);
    core.drawImage(work, 0, 0);
  }
  if (g.entryY != null || g.allGain) {
    // in profit: the thick line, and its own light (the light belongs to the gain, never to the case)
    let c = ctxOf(work);
    trace(c, g, dy); c.strokeStyle = up; c.lineWidth = 9; c.stroke();
    c.strokeStyle = "rgba(255,255,255,.34)"; c.lineWidth = 2.4; c.stroke();
    keep(c, g.gainUp);
    core.drawImage(work, 0, 0);
    c = ctxOf(work);
    trace(c, g, dy); c.strokeStyle = up; c.lineWidth = 9;
    c.shadowColor = fade(up, 0.8); c.shadowBlur = 38; c.stroke();
    c.shadowColor = fade(up, 0.55); c.shadowBlur = 14; c.stroke();
    c.shadowBlur = 0; c.shadowColor = "transparent";
    keep(c, g.gainUp);
    bloom.drawImage(work, 0, 0);
  }
  lines.unshift(made);
  return made;
}

// ---- pictures ----
const BASE = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
const pics = new Map<string, HTMLImageElement>();
function load(src: string | null | undefined): Promise<void> {
  if (!src || pics.has(src)) return Promise.resolve();
  return new Promise<void>((done) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => { pics.set(src, i); done(); };
    i.onerror = () => done();
    i.src = src.startsWith("/") ? BASE + src : src;
  });
}
const frameSrc = (id: string) => `/case/frames/${id}.webp`;
/** Is this picture a dark glyph standing free (Ethereum's)? Then its tile is the light one, or the mark is lost on
 * the bed. A mark that fills its square (Solana's black disc) brings its own ground and is left alone. Measured on
 * the picture itself: under 60 % of it painted, and the middle painted pixel darker than 70 of 255. */
const darks = new Map<string, boolean>();
function isDark(src: string, img: HTMLImageElement): boolean {
  const hit = darks.get(src);
  if (hit != null) return hit;
  let dark = false;
  try {
    const cv = document.createElement("canvas"); cv.width = 24; cv.height = 24;
    const c = cv.getContext("2d")!; c.drawImage(img, 0, 0, 24, 24);
    const d = c.getImageData(0, 0, 24, 24).data, lum: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 127) lum.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
    lum.sort((a, b) => a - b);
    dark = lum.length > 12 && lum.length < 0.6 * 576 && lum[lum.length >> 1]! < 70;
  } catch { dark = false; }
  darks.set(src, dark);
  return dark;
}
function face(src: string, family: string, desc: FontFaceDescriptors): Promise<void> {
  if (typeof FontFace === "undefined") return Promise.resolve();
  const f = new FontFace(family, `url(${BASE}${src})`, desc);
  return f.load().then((x) => { document.fonts.add(x); }, () => undefined);
}
/** a picture drawn to cover a box */
function cover(c: C2, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const iw = img.naturalWidth || w, ih = img.naturalHeight || h, k = Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k;
  c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

const lookOf = (skin: Skin): CaseLook => CASE_LOOKS[skin.id];

// ---- the layers ----

/** THE FRAME: the PNL case frame for this skin as the kit paints it, and the chin's words for this trader. */
function frame(c: C2, skin: Skin, trade: Trade) {
  const L = lookOf(skin), img = pics.get(frameSrc(skin.id));
  if (img) c.drawImage(img, 0, 0, FW, FH);
  else {
    // the kit's case in its own tokens, should a picture not have arrived: the body, the lean, the slash, the window
    c.save();
    rr(c, 0, 0, FW, FH, CASE.radius); c.clip();
    const stops = L.grad ?? [L.hi, L.hi], body = c.createLinearGradient(0, FH, FW * 0.5, 0);
    stops.forEach((col, i) => body.addColorStop(i / Math.max(1, stops.length - 1), col));
    c.fillStyle = body; c.fillRect(0, 0, FW, FH);
    if (L.split) {
      const foot = FW * 0.38, rise = FH * 0.249, top = FH - CASE.chin, k = CASE.chin / FH;
      c.fillStyle = L.lo; c.beginPath(); c.moveTo(0, 0); c.lineTo(foot + rise, 0); c.lineTo(foot, FH); c.lineTo(0, FH); c.closePath(); c.fill();
      c.fillStyle = L.slash; c.beginPath(); c.moveTo(foot + rise * k - 4.5, top); c.lineTo(foot + rise * k + 4.5, top); c.lineTo(foot + 4.5, FH); c.lineTo(foot - 4.5, FH); c.closePath(); c.fill();
    }
    c.restore();
    c.save(); c.globalCompositeOperation = "destination-out"; rr(c, CASE.bezel, CASE.bezel, SW, SH, CASE.screenRadius); c.fill(); c.restore();
  }
  chinWords(c, skin, trade);
}

/** The chin's slot (the kit's third panel: follow the trader), set larger than the kit's 17 / 34 px so it still reads
 * at the object's size; it shrinks to fit a long handle and never reaches a partner's mark on the left. Drawn where
 * the kit's chin is; a case grown at its foot (src/case/keys.ts) moves the context down first. */
export function chinWords(c: C2, skin: Skin, trade: Trade, keyed?: { right: number; cy: number; box: number; link?: string }) {
  const L = lookOf(skin);
  const right = keyed?.right ?? FW - 54, box = keyed?.box ?? 400, cy = keyed?.cy ?? FH - CASE.chin / 2 + 1;
  // the keyed case drops the kicker: its FOLLOW key says it
  if (!keyed) { c.fillStyle = L.dimOnHi; lab(c, 24, 0.18); say(c, "FOLLOW THE TRADER", right, cy - 18, "right"); }
  // the keyed case prints the address its SHARE key hands on, when the page names one
  const link = keyed?.link ?? `pnl.meme/live/${trade.handle.toLowerCase()}`;
  let size = 44; lab(c, size, 0);
  const w = wide(c, link); if (w > box) { size = Math.max(24, Math.floor((size * box) / w)); lab(c, size, 0); }
  // keyed: the line's ink centred on the badge's row; the kit's chin: its own baseline under the kicker
  const m = c.measureText(link), base = keyed ? cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : cy + 31;
  c.fillStyle = L.onHi; say(c, link, right, base, "right");
}

/** THE SCREEN: the bed of dark glass, the scale on the right, a faint grid of time. Opaque. */
function screen(c: C2, trade: Trade, ride = false) {
  const g = geoOf(trade);
  const bed = c.createLinearGradient(0, 0, 0, SH);
  bed.addColorStop(0, "#0D0E15"); bed.addColorStop(0.55, "#08090E"); bed.addColorStop(1, "#06070A");
  c.fillStyle = bed; c.fillRect(0, 0, SW, SH);
  // the glass is a little lighter where the trade is
  const lift = c.createRadialGradient(SW * 0.46, 440, 0, SW * 0.46, 440, 620);
  lift.addColorStop(0, "rgba(120,130,170,.07)"); lift.addColorStop(1, "rgba(120,130,170,0)");
  c.fillStyle = lift; c.fillRect(0, 0, SW, SH);
  // time: six quiet divisions (solid hairlines; a dash is kept for the entry, which is a threshold)
  c.fillStyle = "rgba(255,255,255,.035)";
  for (let i = 0; i <= 6; i++) c.fillRect(Math.round(PLOT.x0 + ((PLOT.x1 - PLOT.x0) / 6) * i) - 1, PLOT.y0 - 22, 2, PLOT.y1 - PLOT.y0 + 44);
  // price: the round levels, named on the right, where the riding price passes them. A level keeps its line but
  // gives up its name where the entry's dash runs or where the price comes to rest, so no two words ever share a place.
  txt(c, 28);
  const rest = chipY(yAt(g, PLOT.x1));
  for (const s of g.scale) {
    c.fillStyle = "rgba(255,255,255,.055)"; c.fillRect(PLOT.x0, Math.round(s.y) - 1, RIGHT - PLOT.x0, 2);
    if (ride) continue; // the names ride with the price tag, on its own sheet (chart, `namesRide`)
    const top = s.y - 36, bottom = s.y - 4;
    if (bottom > rest - 10 && top < rest + CHIP_H + 10) continue;
    if (g.entryY != null && g.entryY > top - 8 && g.entryY < bottom + 12) continue;
    c.fillStyle = "rgba(138,141,166,.92)"; say(c, s.word, RIGHT, s.y - 10, "right");
  }
}

/** THE HEADER: who (the face, the handle, the place on the board, the day) and what (the coin, the side). */
function header(c: C2, skin: Skin, trade: Trade) {
  const L = lookOf(skin), T = trade as CaseTrade;
  // what, on the right: the coin's own mark (a mark is known faster than a word is read), its ticker, the side
  const bottom = HEAD.tabY + HEAD.tabH, tile = bottom - HEAD.top, tx = RIGHT - tile, ty = HEAD.top, art = T.art ? pics.get(T.art) : undefined;
  const mark = !!art && T.art!.endsWith(".svg"), light = mark && isDark(T.art!, art!);
  c.save(); rr(c, tx, ty, tile, tile, 28); c.clip();
  c.fillStyle = light ? "#DFE2EA" : "#15161E"; c.fillRect(tx, ty, tile, tile);
  if (art) { const inset = mark ? 14 : 0; cover(c, art, tx + inset, ty + inset, tile - 2 * inset, tile - 2 * inset); }
  else { c.fillStyle = FG; disp(c, 52); say(c, trade.coin.slice(0, 1).toUpperCase(), tx + tile / 2, ty + tile / 2 + capH(c) / 2, "center"); }
  c.restore();
  c.save(); rr(c, tx, ty, tile, tile, 28); c.clip(); rr(c, tx, ty, tile, tile, 28); c.lineWidth = 4; c.strokeStyle = "rgba(255,255,255,.18)"; c.stroke(); c.restore();
  const coin = `$${trade.coin.toUpperCase()}`, cs = fitDisp(c, coin, HEAD.coin, 280);
  disp(c, cs); c.fillStyle = FG;
  const cw = say(c, coin, tx - 22, HEAD.top + 2 + capH(c) + (HEAD.coin - cs) * 0.36, "right");
  const side = trade.board === "perps" ? `${trade.side}${trade.lev ? ` ${trade.lev}x` : ""}`.toUpperCase() : "SPOT BUY";
  tab(c, tx - 22, HEAD.tabY, HEAD.tabH, side, "rgba(255,255,255,.1)", FG, "right");

  // who, on the left
  const r = 50, cx = PAD + r + 7, cy = (HEAD.top + bottom) / 2, pic = trade.face ? pics.get(trade.face) : undefined;
  c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
  if (pic) cover(c, pic, cx - r, cy - r, 2 * r, 2 * r);
  else {
    // no picture on the board: the kit's stand-in, the initial on the case's own two colours
    const gr = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gr.addColorStop(0, L.hi); gr.addColorStop(1, L.lo);
    c.fillStyle = gr; c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    c.fillStyle = L.onHi; disp(c, 54); say(c, trade.handle.slice(0, 1).toUpperCase(), cx, cy + capH(c) / 2, "center");
  }
  c.restore();
  // the kit's two rings: a gap of the bed, then the case's own light colour
  c.beginPath(); c.arc(cx, cy, r + 5, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = L.k; c.stroke();
  const nx = cx + r + 27, name = trade.handle.toUpperCase(), ns = fitDisp(c, name, HEAD.name, tx - 22 - cw - 30 - nx);
  disp(c, ns); c.fillStyle = FG; say(c, name, nx, HEAD.top + capH(c) + (HEAD.name - ns) * 0.36);
  const place = trade.rank ? `#${trade.rank} ${trade.board}`.toUpperCase() : trade.board.toUpperCase();
  const pw = tab(c, nx, HEAD.tabY, HEAD.tabH, place, L.k, L.kInk);
  lab(c, 26, 0.12);
  if ((trade as CaseTrade).live) {
    // an open position the case follows: a lit dot and LIVE, in the case's own up colour, where a closed trade names its day
    const ly = HEAD.tabY + (HEAD.tabH + capH(c)) / 2, lx = nx + pw + 16;
    c.fillStyle = lookOf(skin).up; c.beginPath(); c.arc(lx + 7, HEAD.tabY + HEAD.tabH / 2, 7, 0, Math.PI * 2); c.fill();
    say(c, "LIVE", lx + 22, ly);
  } else { c.fillStyle = DIM; say(c, day(trade.at), nx + pw + 16, HEAD.tabY + (HEAD.tabH + capH(c)) / 2); }
}

/** THE CHART: the trade, replayed. */
function chart(c: C2, skin: Skin, trade: Trade, t: number, ride = false) {
  const up = lookOf(skin).up, g = geoOf(trade), f = penAt(t);
  const penX = PLOT.x0 + f * (PLOT.x1 - PLOT.x0), penY = yAt(g, penX);
  const p = shownPrice(g, trade, f);
  const gain = g.entryY == null ? g.allGain : (p - trade.entry) * (g.gainUp ? 1 : -1) >= 0, tone = gain ? up : DN;

  // `namesRide`: the scale's names on the tag's own sheet, so the tag never slides over a name painted on a sheet a depth
  // behind it (on a phone a name such as "$6M" would show sliced). A name shows whole or not at all: it
  // fades out as the tag comes within 20 of it and is gone inside 6, the entry's dash keeping its own room.
  if (ride) {
    const tagY = chipY(penY);
    txt(c, 28);
    for (const s of g.scale) {
      const top = s.y - 36, bottom = s.y - 4;
      if (g.entryY != null && g.entryY > top - 8 && g.entryY < bottom + 12) continue;
      const gap = Math.max(top - (tagY + CHIP_H), tagY - bottom, 0), a = Math.min(1, Math.max(0, (gap - 6) / 14));
      if (a <= 0) continue;
      c.fillStyle = `rgba(138,141,166,${(0.92 * a).toFixed(3)})`; say(c, s.word, RIGHT, s.y - 10, "right");
    }
  }

  // the entry: the level the whole trade is measured against (a dash, as a threshold is drawn)
  if (g.entryY != null) {
    c.save(); c.strokeStyle = "rgba(243,244,250,.36)"; c.lineWidth = 2.5; c.setLineDash([11, 11]);
    c.beginPath(); c.moveTo(PLOT.x0, g.entryY); c.lineTo(RIGHT, g.entryY); c.stroke(); c.restore();
  }

  // the line, uncovered up to the pen. Its light comes first and stops short of the pen, thinning over its last
  // stretch (the pen carries its own light there): the glow of a move still to come is never seen ahead of it.
  const line = lineOf(trade, g, up);
  if (f >= 1) c.drawImage(line.bloom, 0, ZONE.y);
  else {
    const strip = (x0: number, x1: number, a: number) => {
      const a0 = Math.max(0, Math.floor(x0)), a1 = Math.min(SW, Math.floor(x1));
      if (a1 <= a0) return;
      c.globalAlpha = a; c.drawImage(line.bloom, a0, 0, a1 - a0, ZONE.h, a0, ZONE.y, a1 - a0, ZONE.h);
    };
    c.save();
    strip(0, penX - 54, 1);
    for (let i = 0; i < 6; i++) strip(penX - 54 + i * 7, penX - 47 + i * 7, 1 - (i + 1) / 7);
    c.restore();
  }
  const upTo = Math.min(SW, Math.ceil(penX));
  if (upTo > 0) c.drawImage(line.core, 0, 0, upTo, ZONE.h, 0, ZONE.y, upTo, ZONE.h);

  // the trader's fills, as the pen passes them: a buy is filled, a sell is open; each wears a ring of the bed
  for (const m of g.fills) {
    if (m.x > penX) break;
    const k = outBack(clamp01((penX - m.x) / 30));
    c.beginPath(); c.arc(m.x, m.y, 12.5 * k, 0, Math.PI * 2); c.fillStyle = BED; c.fill();
    c.beginPath(); c.arc(m.x, m.y, 8.5 * k, 0, Math.PI * 2);
    if (m.buy) { c.fillStyle = FG; c.fill(); }
    else { c.lineWidth = 3.5; c.strokeStyle = FG; c.stroke(); }
  }

  // the levels the position passed, named where it passed them
  for (const m of g.passed) {
    if (m.x > penX) continue;
    const k = outBack(clamp01((penX - m.x) / 44)), h = 44 * k;
    if (k < 0.08) continue;
    // on the side the price was heading (above a rising line, below a falling one), unless the band ends there
    const above = g.gainUp ? m.y - 74 > ZONE.y : m.y + 74 > ZONE.y + ZONE.h;
    const ty = above ? m.y - 24 - h : m.y + 24;
    c.save(); c.globalAlpha = clamp01(k);
    lab(c, Math.round(h * 0.57)); const w = Math.round(wide(c, m.word) + h * 1.06);
    tab(c, m.x - w / 2, ty, h, m.word, up, INK_ON_TONE);
    c.restore();
    c.beginPath(); c.arc(m.x, m.y, 9 * k, 0, Math.PI * 2); c.fillStyle = BED; c.fill();
    c.beginPath(); c.arc(m.x, m.y, 5.5 * k, 0, Math.PI * 2); c.fillStyle = "#FFFFFF"; c.fill();
  }

  // the entry's name, on the side of the level the gain is not on (or at the edge it lies beyond)
  lab(c, 26, 0.14);
  const ew = wide(c, "ENTRY"), eh = 42, tri = g.entryY == null ? 26 : 0, bw = ew + 30 + tri;
  const ey = g.entryY != null ? (g.gainUp ? g.entryY + 9 : g.entryY - 9 - eh) : g.entryAbove ? PLOT.y0 - 36 : PLOT.y1 - 6;
  // it sits on its level at the first stretch the finished path leaves clear, so it never covers the line
  if (g.entryX == null) {
    g.entryX = PLOT.x0;
    if (g.entryY != null) {
      seek: for (let x = PLOT.x0; x <= PLOT.x1 - bw - 120; x += 14) {
        for (let q = Math.max(PLOT.x0, x - 10); q <= x + bw + 10; q += 6) { const y = yAt(g, q); if (y > ey - 14 && y < ey + eh + 14) continue seek; }
        g.entryX = x; break;
      }
    }
  }
  const ex = g.entryX;
  rr(c, ex, ey, bw, eh, 10); c.fillStyle = "rgba(9,10,15,.9)"; c.fill();
  c.fillStyle = "rgba(243,244,250,.82)"; say(c, "ENTRY", ex + 15, ey + (eh + capH(c)) / 2);
  if (tri) {
    const ax = ex + 15 + ew + 16, ay = ey + eh / 2, s = g.entryAbove ? -1 : 1;
    c.beginPath(); c.moveTo(ax - 8, ay - 5 * s); c.lineTo(ax + 8, ay - 5 * s); c.lineTo(ax, ay + 7 * s); c.closePath(); c.fill();
  }

  // the price, riding the right edge at the pen's height (the market's level, on the right, where a chart is read)
  const word = level(trade, p);
  txt(c, 30);
  const lw = wide(c, word) + 32, lh = CHIP_H, lx = RIGHT - lw, ly = chipY(penY);
  if (lx - 8 > penX + 22) {
    c.save(); c.strokeStyle = fade(tone, 0.6); c.lineWidth = 2.5; c.setLineDash([5, 8]);
    c.beginPath(); c.moveTo(penX + 22, penY); c.lineTo(lx - 8, penY); c.stroke(); c.restore();
  }
  rr(c, lx, ly, lw, lh, 12); c.fillStyle = tone; c.fill();
  c.fillStyle = INK_ON_TONE; say(c, word, lx + 16, ly + (lh + capH(c)) / 2);

  // the live point: the pen's own light, then the kit's warm dot; once the price has landed, it beats
  const glow = c.createRadialGradient(penX, penY, 0, penX, penY, 48);
  glow.addColorStop(0, fade(tone, 0.5)); glow.addColorStop(1, fade(tone, 0));
  c.fillStyle = glow; c.fillRect(penX - 48, penY - 48, 96, 96);
  if (t >= LAND) {
    const beat = ((t - LAND) / PULSE) % 1;
    if (beat > 0.001) { c.beginPath(); c.arc(penX, penY, 17 + 30 * outCubic(beat), 0, Math.PI * 2); c.strokeStyle = fade(NOW, 0.6 * (1 - beat)); c.lineWidth = 3.5; c.stroke(); }
  }
  c.beginPath(); c.arc(penX, penY, 17, 0, Math.PI * 2); c.fillStyle = fade(NOW, 0.2); c.fill(); c.strokeStyle = fade(NOW, 0.55); c.lineWidth = 2.5; c.stroke();
  c.beginPath(); c.arc(penX, penY, 7.5, 0, Math.PI * 2); c.fillStyle = NOW; c.fill();
  c.beginPath(); c.arc(penX, penY, 3, 0, Math.PI * 2); c.fillStyle = "#FFFFFF"; c.fill();
}

/** THE FIGURES: what the trade made, counting with the price; the return; size, entry, now. */
/** A painter made with `steadyFigure` counts its profit from the price averaged over the last tenth of the path behind
 *  the pen, the window closing to nothing as the pen lands (exact from there). A trade that chops round its entry for
 *  most of its life (blknoiz06's BTC short: +-$2k for 250 of its 278 hours, then $310k) otherwise swung the figure
 *  +-$50-100k and flipped its colour every few frames, a slot machine, not a replay (simulated: 35 reversals before
 *  the landing run, the largest step $46k a frame; averaged: 7, $11k). Every figure that
 *  names the pen's price reads this one price: the profit, its return, NOW and the chart's tag (its words and its
 *  colour); only the line is exact. With the tag and NOW exact and the profit averaged they disagreed in 30 of 63
 *  frames (e.g. NOW $60,760 on a red tag beside +$45,497). */
let steadyFigure = false;
const STEADY = { span: 0.1, close: 0.12, samples: 24 } as const;
function shownPrice(g: Geo, trade: Trade, f: number): number {
  if (f >= 1) return trade.now;
  const at = (q: number) => priceAtY(g, yAt(g, PLOT.x0 + q * (PLOT.x1 - PLOT.x0)));
  const d = steadyFigure ? STEADY.span * Math.min(1, (1 - f) / STEADY.close) : 0;
  if (d <= 0) return at(f);
  let sum = 0;
  for (let k = 0; k < STEADY.samples; k++) sum += at(Math.max(0, f - (d * k) / (STEADY.samples - 1)));
  return sum / STEADY.samples;
}
function figures(c: C2, skin: Skin, trade: Trade, t: number) {
  const up = lookOf(skin).up, g = geoOf(trade), f = penAt(t);
  const p = shownPrice(g, trade, f);
  const share = f >= 1 ? 1 : (p - trade.entry) / (trade.now - trade.entry || 1);
  const pnl = trade.pnlUsd * share, pct = trade.pnlPct * share, gain = pnl >= 0, tone = gain ? up : DN;

  // the one figure: sized once, for the widest it gets on the way, so it never breathes or runs out while it counts
  const whole = Math.abs(trade.pnlUsd) >= 10000;
  const size = Math.min(fitDisp(c, profit(trade.pnlUsd, whole), FIG.max, SW - 2 * PAD), fitDisp(c, profit(Math.abs(trade.pnlUsd) * g.peak, whole), FIG.max, SW - 2 * PAD));
  disp(c, size);
  const base = FIG.top + capH(c) + (FIG.max - size) * 0.4, word = profit(pnl, whole);
  // its light answers an event (the figure landing) and is all but gone at rest: light is never decoration
  const lit = t >= LAND ? 0.1 + 0.6 * Math.exp(-(t - LAND) / 0.4) : t <= 0 ? 0.1 : 0.05;
  c.save(); c.shadowColor = fade(tone, lit); c.shadowBlur = 44; c.fillStyle = tone; say(c, word, PAD, base); c.restore();
  c.fillStyle = tone; say(c, word, PAD, base);

  // the return, as a tab with its direction drawn (never colour alone), and what it is a return on
  const h = 58, y = FIG.rowY, num = `${Math.abs(pct).toFixed(2)}%`;
  lab(c, 32, 0.05);
  // the tab is as wide as the widest return on the way, so the words after it stand still while it counts
  const nw = Math.max(wide(c, num), wide(c, `${Math.abs(trade.pnlPct).toFixed(2)}%`), wide(c, `${Math.abs(trade.pnlPct * g.peak).toFixed(2)}%`)), w = nw + 34 + h * 1.0;
  slant(c, PAD, y, w, h); c.fillStyle = tone; c.fill();
  c.fillStyle = INK_ON_TONE;
  const ax = PAD + h * 0.5 + 11, ay = y + h / 2, s = gain ? 1 : -1;
  c.beginPath(); c.moveTo(ax - 11, ay + 8 * s); c.lineTo(ax + 11, ay + 8 * s); c.lineTo(ax, ay - 10 * s); c.closePath(); c.fill();
  say(c, num, ax + 23, y + (h + capH(c)) / 2);
  // a perp's return is Hyperliquid's return on equity: the profit over the entry's notional divided by the leverage
  // (not over marginUsed, which on a cross account is the whole account's), so that margin is what is named
  const margin = trade.lev && trade.now ? (trade.sizeUsd * trade.entry) / trade.now / trade.lev : 0;
  const on = trade.board === "perps" ? (margin ? `ON ${compact(margin)} MARGIN` : "ON MARGIN") : `ON ${compact(trade.sizeUsd)} IN`;
  lab(c, 28, 0.12); c.fillStyle = DIM; say(c, on, PAD + w + 20, y + (h + capH(c)) / 2);

  // one rule, then the three facts
  c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(PAD, FIG.rule, SW - 2 * PAD, 2);
  const cells: [string, string][] = [
    [trade.board === "perps" ? "SIZE" : "INVESTED", compact(trade.sizeUsd)],
    ["AVG ENTRY", level(trade, trade.entry)],
    ["NOW", level(trade, p)],
  ];
  const cw = (SW - 2 * PAD) / 3;
  cells.forEach(([k, v], i) => {
    const x = PAD + cw * i;
    lab(c, 28, 0.12); c.fillStyle = DIM; say(c, k, x, FIG.cellsY + capH(c));
    const vs = fitDisp(c, v, 58, cw - 24); disp(c, vs); c.fillStyle = FG; say(c, v, x, FIG.cellsY + 34 + capH(c) + (58 - vs) * 0.36);
  });
}

/** The painter. `trades` are the cases' trades: their pictures, the frames and the type are fetched once, and
 * `ready` resolves when they are in. */
/** `namesRide` (the keyed case only): the scale's names are painted with the price tag on the chart's sheet and give way
 * to it, instead of once on the screen's sheet a depth behind it; every other case paints them as it always has. */
/** `frames` (the keyed case: none): the looks whose frame pictures the frame layer will paint, fetched with the rest; every
 * other case fetches them all, as it always has. The keyed case paints its own grown frame and never this layer, and the
 * fifteen pictures were 2 MB on its page's way to its first frame. */
export function createPainter(trades: Trade[] = [], opts: { namesRide?: boolean; frames?: readonly string[]; memoryLines?: boolean; steadyFigure?: boolean } = {}): CasePainter & CasePainterExtras {
  const ride = opts.namesRide === true;
  if (opts.memoryLines) memoryLines = true;
  if (opts.steadyFigure) steadyFigure = true;
  const ready = Promise.all([
    face("/case/fonts/Anton-Regular.ttf", "PNL Case Display", { weight: "400" }),
    face("/case/fonts/HankenGrotesk-800-italic.ttf", "PNL Case Label", { weight: "800", style: "italic" }),
    face("/case/fonts/HankenGrotesk-700.ttf", "PNL Case Text", { weight: "700" }),
    ...(opts.frames ?? Object.keys(CASE_LOOKS)).map((id) => load(frameSrc(id))),
    ...trades.flatMap((t) => [load(t.face), load((t as CaseTrade).art)]),
  ]).then(() => undefined);
  return {
    ready,
    size: (layer: Layer) => (layer === "frame" ? { w: FW, h: FH } : { w: SW, h: SH }),
    paint(layer, c, skin, trade, t) {
      c.save();
      if (layer === "frame") frame(c, skin, trade);
      else if (layer === "screen") screen(c, trade, ride);
      else if (layer === "header") header(c, skin, trade);
      else if (layer === "chart") chart(c, skin, trade, t, ride);
      else figures(c, skin, trade, t);
      c.restore();
    },
    nowUV(trade, t) {
      if (t < 0) return null;
      const g = geoOf(trade), x = PLOT.x0 + penAt(t) * (PLOT.x1 - PLOT.x0);
      return { u: x / SW, v: 1 - yAt(g, x) / SH };
    },
    duration: () => DUR,
    rate: (layer: Layer) => (layer === "chart" ? 30 : layer === "figures" ? 15 : 0),
    tone: (skin) => lookOf(skin).up,
  };
}
export default createPainter;
