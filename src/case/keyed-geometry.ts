// THE KEYED CASE AS A SOLID: the hero's PNL case (stack-geometry.ts), grown at its foot by the measures the PNL case
// frame was rendered for (keys.ts GROW), with real keycaps. Same body, same rim, same chamfer into the well, same ledge,
// same glass: only the well and the body are taller, so the print (the PNL case frame,
// public/case/frames/pnl-keys.webp) and everything above the old screen's foot are the showcase's case.
//
// The kit's units (a case 1028 wide, y down from its top) map to the scene exactly as the hero's case does, so the
// display, its glass and the light in that glass (stack-light.ts reads SCREEN and GLASS) sit where they sit there:
//   x = (kx - 514) / 1028,  y = (660 - ky) / 1028   (the body runs on below the hero case's foot)
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, PlaneGeometry, Shape, ShapeGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CASE } from "./contract";
import { CHIN_ROW1, GROW, HERO_SHARE, KEY as KEY_H, KEY_SCREEN, PITCH, SCREEN_ROW } from "./keys";
import { BEVEL, BEVEL_Z, GLASS, LEDGE, PX, RIM, SCREEN, T, W, WELL, Z, rounded } from "./stack-geometry";

/** The grown case's height in kit units, and in the scene. */
export const KH = CASE.h + GROW.screen + GROW.chin;
export const HK = KH * PX;
/** kit units to scene units */
export const sx = (kx: number) => (kx - CASE.w / 2) * PX;
export const sy = (ky: number) => (CASE.h / 2 - ky) * PX;
/** the body's middle (it is centred on the hero case's middle above, and runs on below) */
export const BODY_CY = sy(KH / 2);

/** The well, grown by the key bed: the display's 1124 rows, then GROW.screen more. */
const WELL_K = { x0: CASE.bezel, x1: CASE.w - CASE.bezel, y0: CASE.bezel, y1: CASE.bezel + (CASE.h - CASE.bezel - CASE.chin) + GROW.screen } as const;
export const WELL_S = { cx: 0, cy: sy((WELL_K.y0 + WELL_K.y1) / 2), w: (WELL_K.x1 - WELL_K.x0) * PX, h: (WELL_K.y1 - WELL_K.y0) * PX, r: CASE.screenRadius * PX } as const;
/** The key bed: the well under the display, a dark plinth under the ledge, so a key standing on it is flush with the ledge
 * (CAP.thick, and a hair). */
export const BED_K = { y0: CASE.bezel + (CASE.h - CASE.bezel - CASE.chin), y1: WELL_K.y1 } as const;
export const BED_TOP = Z.ledge - 0.036;

// ---- the keys (kit units). One grid for both places: the figures' own margins in the well (x 68 to 960), two equal
// columns with one gutter. A key is the kit's slanted tab (paint.ts `slant`: its cut is 0.29 of its height). ----
export const KEY = { h: KEY_H, screenH: KEY_SCREEN, gutter: 28, left: CASE.bezel + 44, right: CASE.w - CASE.bezel - 44 } as const;
const HALF = (KEY.right - KEY.left - KEY.gutter) / 2;
/** How far the bed (a plinth, bedGeometry) stands past the screen keys' outer edges: their contact shadow (8 out, nothing
 * left at its rim) stays on it, and the 38 between it and each wall keep the display's depth (footGeometry). */
const BED_MARGIN = 6;
/** the rows: one on the bed (SCREEN_ROW under the display's foot), two on the chin under its badge row (the chin starts at
 * BED_K.y1), PITCH apart */
export const ROWS = { screen: BED_K.y0 + SCREEN_ROW, chin1: BED_K.y1 + CHIN_ROW1, chin2: BED_K.y1 + CHIN_ROW1 + PITCH } as const;
/** a row's key height: the screen's one-word keys are a little lower than the chin's */
export const rowH = (row: keyof typeof ROWS) => (row === "screen" ? KEY.screenH : KEY.h);
/** COPY TRADER's width on the chin's last row (keys.ts HERO_SHARE); the rows above stay equal halves on one gutter. */
const WIDE = Math.round(2 * HALF * HERO_SHARE);
/** a column's left edge and width in kit units */
export function colSpan(row: keyof typeof ROWS, col: 0 | 1): { x: number; w: number } {
  const first = row === "chin2" ? WIDE : HALF;
  return col === 0 ? { x: KEY.left, w: first } : { x: KEY.left + first + KEY.gutter, w: 2 * HALF - first };
}
/** a key's box in kit units (its tab's footprint), for painting what lies under it */
export function keyBox(row: keyof typeof ROWS, col: 0 | 1) {
  const c = colSpan(row, col);
  return { x: c.x, y: ROWS[row], w: c.w, h: rowH(row) };
}
export type KeyPlace = "screen" | "chin";
/** A key's footprint: its middle in the scene, its size in the scene, where it stands. */
export type KeySeat = { cx: number; cy: number; w: number; h: number; place: KeyPlace; row: keyof typeof ROWS; col: 0 | 1 };
export function keySeats(): KeySeat[] {
  const seat = (row: keyof typeof ROWS, col: 0 | 1): KeySeat => {
    const c = colSpan(row, col), y0 = ROWS[row], h = rowH(row);
    return { cx: sx(c.x + c.w / 2), cy: sy(y0 + h / 2), w: c.w * PX, h: h * PX, place: row === "screen" ? "screen" : "chin", row, col };
  };
  return [seat("screen", 0), seat("screen", 1), seat("chin1", 0), seat("chin1", 1), seat("chin2", 0), seat("chin2", 1)];
}
/** The slant: the cut over the height. */
export const CUT = 0.29;
const COS = 1 / Math.sqrt(1 + CUT * CUT);
/** A slanted tab grown evenly by d on every side (an offset parallelogram keeps its slope). */
export const grown = (w: number, h: number, d: number) => ({ w: w + 2 * d * (1 / COS + CUT), h: h + 2 * d });
/** The tab's four corners, its top edge cut back on the left and its foot on the right (it leans as the kit's slash). */
export function slantCorners(cx: number, cy: number, w: number, h: number): [number, number][] {
  const cut = h * CUT;
  return [[cx - w / 2 + cut, cy + h / 2], [cx + w / 2, cy + h / 2], [cx + w / 2 - cut, cy - h / 2], [cx - w / 2, cy - h / 2]];
}
/** The tab as a path with rounded corners (each corner eased by r along both of its edges). */
export function slant<P extends Path>(p: P, cx: number, cy: number, w: number, h: number, r: number): P {
  const pts = slantCorners(cx, cy, w, h), n = pts.length;
  const toward = (a: [number, number], b: [number, number], d: number): [number, number] => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    return [a[0] + (dx / l) * d, a[1] + (dy / l) * d];
  };
  for (let i = 0; i < n; i++) {
    const c = pts[i]!, prev = pts[(i + n - 1) % n]!, next = pts[(i + 1) % n]!;
    const a = toward(c, prev, r), b = toward(c, next, r);
    if (i === 0) p.moveTo(a[0], a[1]); else p.lineTo(a[0], a[1]);
    p.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  }
  p.closePath();
  return p;
}

/** A keycap: the tab extruded 41 units tall, its top edge rounded over by 9 (so the round-over carries a line of the key
 * lamp all the way round), its legend's face flat. On the chin it stands 24 proud of the lacquer (CHIN_PROUD): its
 * skirt shows at the case's lean, and its shadow falls a key's thickness away. */
export const CAP = { thick: 0.04, bevelZ: 0.009, bevel: 0.009, r: 16 * PX } as const;
export const CHIN_PROUD = 24 * PX;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function keycapGeometry(w: number, h: number): BufferGeometry {
  // the extrusion's caps are the shape itself and its sides stand out by the bevel: the shape is the key less the bevel
  const inner = grown(w, h, -CAP.bevel);
  const depth = CAP.thick - 2 * CAP.bevelZ;
  const raw = new ExtrudeGeometry(slant(new Shape(), 0, 0, inner.w, inner.h, CAP.r - CAP.bevel), { depth, bevelEnabled: true, bevelThickness: CAP.bevelZ, bevelSize: CAP.bevel, bevelSegments: 8, curveSegments: 8 });
  raw.translate(0, 0, -depth / 2);
  raw.deleteAttribute("normal"); raw.deleteAttribute("uv"); raw.clearGroups();
  const g = mergeVertices(raw, 1e-6);
  raw.dispose();
  g.computeVertexNormals();
  // the legend is projected from the front over the key's whole footprint: the sides read its edge, the key's own colour
  const p = g.attributes.position!, n = g.attributes.normal!, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = Math.min(1, Math.max(0, p.getX(i) / w + 0.5)); uv[i * 2 + 1] = Math.min(1, Math.max(0, p.getY(i) / h + 0.5));
    // the skirt: the same material a fifth darker than the face (a cap's walls are moulded, its face is the lit plane)
    const k = 0.8 + 0.2 * smooth(0.3, 0.96, n.getZ(i));
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("color", new BufferAttribute(col, 3));
  return g;
}

/** The soft dark a key's foot leaves on what it stands on (the contact shadow the key lamp's map is too coarse for): a
 * band from under the key's edge out to 8 (at 16 one row's skirt runs into the next row's face), darkest at the
 * foot. Three outlines of the same tab, joined as strips; each vertex's alpha is its outline's darkness (the material is
 * black). The alphas are the darkness under a lifted key; at rest the material shows 0.72 of it (keyed.ts SHADOW). */
function seatShadowGeometry(w: number, h: number): BufferGeometry {
  const rings: [number, number][] = [[-2, 0.7], [2, 0.34], [8, 0]];
  const outlines = rings.map(([d]) => {
    const g = grown(w, h, d * PX), pts = slant(new Path(), 0, 0, g.w, g.h, Math.max(2 * PX, CAP.r + d * PX)).getPoints(6);
    if (pts.length > 1 && pts[0]!.equals(pts[pts.length - 1]!)) pts.pop();
    return pts;
  });
  const n = outlines[0]!.length;
  if (outlines.some((o) => o.length !== n)) throw new Error("seat shadow: outlines differ in their points");
  const pos = new Float32Array(rings.length * n * 3), col = new Float32Array(rings.length * n * 4), index: number[] = [];
  outlines.forEach((o, r) => o.forEach((pt, i) => {
    const v = r * n + i;
    pos.set([pt.x, pt.y, 0], v * 3); col.set([0, 0, 0, rings[r]![1]], v * 4);
  }));
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n;
    index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("color", new BufferAttribute(col, 4));
  g.setIndex(index);
  return g;
}

/** The body: the hero's body (stack-geometry.ts bodyGeometry), its outline and its well grown at the foot. */
function bodyGeometry(): BufferGeometry {
  const outerW = W + 2 * RIM - 2 * BEVEL, outerH = HK + 2 * RIM - 2 * BEVEL;
  const shape = rounded(new Shape(), 0, BODY_CY, outerW, outerH, CASE.radius * PX + RIM - BEVEL);
  const grow = 2 * (LEDGE + BEVEL);
  shape.holes.push(rounded(new Path(), WELL_S.cx, WELL_S.cy, WELL_S.w + grow, WELL_S.h + grow, WELL_S.r + LEDGE + BEVEL));
  const depth = T - 2 * BEVEL_Z;
  const raw = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BEVEL_Z, bevelSize: BEVEL, bevelSegments: 8, curveSegments: 16 });
  raw.translate(0, 0, -depth / 2);
  raw.deleteAttribute("normal"); raw.deleteAttribute("uv"); raw.clearGroups();
  const g = mergeVertices(raw, 1e-5);
  raw.dispose();
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!, uv = new Float32Array(p.count * 2);
  const top = sy(0), inset = 13 * PX, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i) / W + 0.5, v = (p.getY(i) - (top - HK)) / HK;
    const onFace = p.getZ(i) > T / 2 - 1e-4 && n.getZ(i) > 0.92;
    if (!onFace) { u = clamp(u, inset / W, 1 - inset / W); v = clamp(v, inset / HK, 1 - inset / HK); }
    uv[i * 2] = clamp(u, 0, 1); uv[i * 2 + 1] = clamp(v, 0, 1);
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  const idx = g.index!, front: number[] = [], back: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    const rear = p.getZ(a) < -T / 2 + 1e-4 && p.getZ(b) < -T / 2 + 1e-4 && p.getZ(c) < -T / 2 + 1e-4;
    (rear ? back : front).push(a, b, c);
  }
  g.setIndex([...front, ...back]);
  g.addGroup(0, front.length, 0);
  g.addGroup(front.length, back.length, 1);
  return g;
}

/** The well's lining, grown: the ledge on top (group 0), the walls inside (group 1), with the walls' own falloff. */
function liningGeometry(): BufferGeometry {
  const shape = rounded(new Shape(), WELL_S.cx, WELL_S.cy, WELL_S.w + 2 * LEDGE, WELL_S.h + 2 * LEDGE, WELL_S.r + LEDGE);
  shape.holes.push(rounded(new Path(), WELL_S.cx, WELL_S.cy, WELL_S.w, WELL_S.h, WELL_S.r));
  const g = new ExtrudeGeometry(shape, { depth: WELL, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, Z.floor);
  const p = g.attributes.position!, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const up = (p.getZ(i) - Z.floor) / WELL, k = 1 - 0.9 * Math.pow(Math.min(1, Math.max(0, up)), 0.7); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
  g.setAttribute("color", new BufferAttribute(col, 3));
  return g;
}

/** THE PANE OF GLASS, grown with the well, so the display and the bed read as one screen. The hero's pane covers the
 * display alone, so its lit rim drew a hairline and two rounded corners at the display's foot, a step over the bed. Here one pane runs from the
 * display's top down to the well's lip, its rim down both sides; the screen's keys stand through it in their own cut-outs
 * (their outline grown by HOLE), so a press travels through the glass, never under it. `rim` is the outline the glass
 * light draws its rim on (stack-light.ts lightGlass). */
export const HOLE = 5;
function paneGeometry(): { geo: BufferGeometry; rim: { cx: number; cy: number; w: number; h: number; r: number } } {
  const top = SCREEN.cy + GLASS.h / 2, bottom = sy(WELL_K.y1) - LEDGE / 2;
  const rim = { cx: SCREEN.cx, cy: (top + bottom) / 2, w: GLASS.w, h: top - bottom, r: GLASS.r };
  const shape = rounded(new Shape(), rim.cx, rim.cy, rim.w, rim.h, rim.r);
  for (const k of keySeats()) {
    if (k.place !== "screen") continue;
    const g = grown(k.w, k.h, HOLE * PX);
    shape.holes.push(slant(new Path(), k.cx, k.cy, g.w, g.h, CAP.r + HOLE * PX));
  }
  return { geo: new ShapeGeometry(shape, 14), rim };
}

/** The key bed: a plinth under the screen's keys, from the display's foot down into the well's lip, BED_MARGIN past the
 * keys on either side. A bed run out to both walls, 0.062 higher than the display's base sheet, shows the well's right
 * wall 38 kit units deep beside the display but only 14 beside the bed at the case's lean, a notch in the wall band
 * at the display's foot. Beside the plinth the well keeps the display's depth (footGeometry),
 * so the band runs down as one line; the plinth's side stays clear of the wall's foot to a view 30 degrees off the face
 * (at rest it is 20). */
function bedGeometry(): BufferGeometry {
  const x0 = sx(KEY.left - BED_MARGIN), x1 = sx(KEY.right + BED_MARGIN), yt = sy(BED_K.y0), yb = sy(BED_K.y1) - LEDGE * 0.5;
  const s = new Shape();
  s.moveTo(x0, yt); s.lineTo(x1, yt); s.lineTo(x1, yb); s.lineTo(x0, yb); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: BED_TOP - Z.floor, bevelEnabled: false });
  g.translate(0, 0, Z.floor);
  return g;
}

/** The well's floor at the display's own depth (a hair behind its base sheet) wherever nothing stands over it: behind the
 * display's foot (the sheet's rounded corners show it) and down both sides of the plinth to the lip. Round each of the
 * well's lower corners it rises to the plinth's top with the corner's angle, so the wall band, as deep as the display's
 * down either side, eases round the corner into the band under the bed (unchanged) instead of stepping. */
function footGeometry(): BufferGeometry {
  const deep = Z.screen - 0.0008, shallow = BED_TOP - 0.0006;
  const pos: number[] = [], index: number[] = [];
  /** a strip from x0 to x1 (scene units), one row of two vertices at each [kit y, z] */
  const strip = (x0: number, x1: number, rows: [number, number][]) => {
    const v = pos.length / 3;
    for (const [ky, z] of rows) pos.push(x0, sy(ky), z, x1, sy(ky), z);
    for (let i = 0; i < rows.length - 1; i++) { const a = v + 2 * i; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  const footTop = BED_K.y0 - CASE.screenRadius - 4;
  strip(-SCREEN.w / 2, SCREEN.w / 2, [[footTop, deep], [BED_K.y0 + 2, deep]]);
  const r = CASE.screenRadius, corner = WELL_K.y1 - r, lip = WELL_K.y1 + LEDGE / 2 / PX, n = 16;
  const rows: [number, number][] = [[BED_K.y0, deep]];
  for (let i = 0; i <= n; i++) {
    const t = i / n, ease = t * t * (3 - 2 * t);
    rows.push([corner + r * Math.sin((t * Math.PI) / 2), deep + (shallow - deep) * ease]);
  }
  rows.push([lip, shallow]);
  // each side from 2 under the plinth's edge out into the lining
  const inner = KEY.right + BED_MARGIN - 2, outer = WELL_K.x1 + LEDGE / 2 / PX;
  strip(sx(inner), sx(outer), rows);
  strip(sx(CASE.w - outer), sx(CASE.w - inner), rows);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

export type KeyedGeometry = {
  body: BufferGeometry; lining: BufferGeometry; floor: BufferGeometry; plate: BufferGeometry; bed: BufferGeometry;
  /** the display's sheets (the hero's screen, unchanged) and its glass, grown to the well's lip, with the outline its rim
   *  is lit on */
  pane: BufferGeometry; glass: BufferGeometry; rim: { cx: number; cy: number; w: number; h: number; r: number };
  /** a key's cap and the soft dark its foot leaves where it stands, one of each per key size (keys of one size share it) */
  cap: (seat: KeySeat) => BufferGeometry; seat: (seat: KeySeat) => BufferGeometry;
  /** the well's floor at the display's depth: behind the display's foot (its rounded corners show the screen's ink, so
   *  the well runs on into the bed unbroken) and down both sides of the bed to the lip */
  foot: BufferGeometry;
  dispose(): void;
};

export function buildKeyedGeometry(): KeyedGeometry {
  const body = bodyGeometry(), lining = liningGeometry(), bed = bedGeometry();
  const floor = new PlaneGeometry(WELL_S.w + 2 * LEDGE, WELL_S.h + 2 * LEDGE);
  floor.translate(WELL_S.cx, WELL_S.cy, Z.floor + 0.0004);
  const plate = new PlaneGeometry(WELL_S.w + 2 * (LEDGE + BEVEL) + 0.02, WELL_S.h + 2 * (LEDGE + BEVEL) + 0.02);
  plate.rotateY(Math.PI); plate.translate(WELL_S.cx, WELL_S.cy, -T / 2 + 0.0006);
  const pane = new PlaneGeometry(SCREEN.w, SCREEN.h);
  pane.translate(SCREEN.cx, SCREEN.cy, 0);
  const { geo: glass, rim } = paneGeometry();
  const caps = new Map<string, BufferGeometry>(), shadows = new Map<string, BufferGeometry>();
  const sized = (made: Map<string, BufferGeometry>, make: (w: number, h: number) => BufferGeometry) => (k: KeySeat) => {
    const at = `${k.w.toFixed(6)}x${k.h.toFixed(6)}`;
    let g = made.get(at);
    if (!g) { g = make(k.w, k.h); made.set(at, g); }
    return g;
  };
  const cap = sized(caps, keycapGeometry), seat = sized(shadows, seatShadowGeometry);
  for (const k of keySeats()) { cap(k); seat(k); }
  const foot = footGeometry();
  const all = [body, lining, floor, plate, bed, pane, glass, ...caps.values(), ...shadows.values(), foot];
  return { body, lining, floor, plate, bed, pane, glass, rim, cap, seat, foot, dispose() { for (const g of all) g.dispose(); } };
}
