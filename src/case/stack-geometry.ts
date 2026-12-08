// THE CASE AS A SOLID. One PNL case, built from the kit's own measures (contract.ts CASE): a thick lacquered body with
// a rounded rim and a chamfer down into the screen well, a ledge around the screen that carries the light, the well's
// walls and floor, and the glass over it. The inside of the well is not print: the layers hang in it at different
// depths (stack.ts), so the screen parallaxes when the case turns. Every case shares these geometries.
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, PlaneGeometry, RingGeometry, Shape, ShapeGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CASE } from "./contract";

/** One kit pixel in scene units: the case's print is 1 wide. */
export const PX = 1 / CASE.w;
export const W = 1;
export const H = CASE.h * PX;
/** The body is this much wider than its print on every side: the rim. The print's edge colour runs over it. */
export const RIM = 0.014;
/** Body thickness, front face to back: a sixth of its width. The frame is THICK, a slab you could pick up, never a
 * card. */
export const T = 0.172;
/** The edge's round-over: narrow across the face (the kit's bezel is only 24 px, so there is no room for more) and deep
 * down the side, so the rim is a soft lip that carries a long highlight instead of a hard corner. */
export const BEVEL = 0.0125;
export const BEVEL_Z = 0.03;
/** The ledge between the chamfer and the glass: the line of light around the screen. */
export const LEDGE = 0.0058;
/** How far the well goes down from the ledge: deep enough that its four sheets stand clearly apart (two sheets at one
 * depth fuse into one picture and the screen goes flat). */
export const WELL = 0.106;

export const SCREEN = {
  w: (CASE.w - 2 * CASE.bezel) * PX,
  h: (CASE.h - CASE.bezel - CASE.chin) * PX,
  cx: 0,
  cy: ((CASE.chin - CASE.bezel) / 2) * PX,
  r: CASE.screenRadius * PX,
} as const;

/** z of the ledge (the top of the well), and of each thing in the well, in the case's own space (front face at T/2). */
const Z_LEDGE = T / 2 - BEVEL_Z;
export const Z = {
  front: T / 2,
  ledge: Z_LEDGE,
  glass: Z_LEDGE - 0.0012,
  figures: Z_LEDGE - 0.014,
  chart: Z_LEDGE - 0.042,
  header: Z_LEDGE - 0.07,
  screen: Z_LEDGE - 0.098,
  /** the one merged picture a case further back wears, mid-well */
  flat: Z_LEDGE - 0.05,
  floor: Z_LEDGE - WELL,
} as const;

/** The pane of glass over the well: it reaches half way onto the ledge. The light in the glass (stack-light.ts) is
 * drawn from these same measures, so the pane's lit rim sits exactly on its cut edge. */
export const GLASS = { w: SCREEN.w + LEDGE, h: SCREEN.h + LEDGE, r: SCREEN.r + LEDGE / 2 } as const;

/** Where the page's lines meet the case: its two edges at the chart's height. */
export const EDGE = { x: W / 2 + RIM, y: SCREEN.cy + SCREEN.h * 0.08 } as const;

export function rounded<P extends Path>(p: P, cx: number, cy: number, w: number, h: number, r: number): P {
  const x = cx - w / 2, y = cy - h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}

/**
 * The body. An extruded rounded frame whose bevel rounds the rim outward and chamfers the opening inward. Its print
 * (the frame layer) is projected straight onto it from the front, so the two-tone runs over the rim and down the
 * sides the way a dipped lacquer would; everything off the front face reads the print a few pixels in from its edge,
 * past the kit's white hairline, so the sides take the case's colour, not the hairline's. The back is its own group.
 */
function bodyGeometry(): BufferGeometry {
  const outerW = W + 2 * RIM - 2 * BEVEL, outerH = H + 2 * RIM - 2 * BEVEL;
  const shape = rounded(new Shape(), 0, 0, outerW, outerH, CASE.radius * PX + RIM - BEVEL);
  const grow = 2 * (LEDGE + BEVEL);
  shape.holes.push(rounded(new Path(), SCREEN.cx, SCREEN.cy, SCREEN.w + grow, SCREEN.h + grow, SCREEN.r + LEDGE + BEVEL));
  const depth = T - 2 * BEVEL_Z;
  const raw = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BEVEL_Z, bevelSize: BEVEL, bevelSegments: 8, curveSegments: 16 });
  raw.translate(0, 0, -depth / 2);
  raw.deleteAttribute("normal"); raw.deleteAttribute("uv"); raw.clearGroups();
  const g = mergeVertices(raw, 1e-5);
  raw.dispose();
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!, uv = new Float32Array(p.count * 2);
  const inset = 13 * PX, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i) / W + 0.5, v = p.getY(i) / H + 0.5;
    const onFace = p.getZ(i) > T / 2 - 1e-4 && n.getZ(i) > 0.92;
    if (!onFace) { u = clamp(u, inset / W, 1 - inset / W); v = clamp(v, inset / H, 1 - inset / H); }
    uv[i * 2] = clamp(u, 0, 1); uv[i * 2 + 1] = clamp(v, 0, 1);
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  // the back is a second group, so it can wear a plain coat (a mirrored print there would read as a mistake)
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

/** The well's lining: a thin collar from the ledge down to the floor. Its top face is the ledge (group 0), its walls
 * the inside of the well (group 1). */
function liningGeometry(): BufferGeometry {
  const shape = rounded(new Shape(), SCREEN.cx, SCREEN.cy, SCREEN.w + 2 * LEDGE, SCREEN.h + 2 * LEDGE, SCREEN.r + LEDGE);
  shape.holes.push(rounded(new Path(), SCREEN.cx, SCREEN.cy, SCREEN.w, SCREEN.h, SCREEN.r));
  const g = new ExtrudeGeometry(shape, { depth: WELL, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, Z.floor);
  // the walls' own falloff: the screen's light is strongest at the floor and gone by the ledge
  const p = g.attributes.position!, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const up = (p.getZ(i) - Z.floor) / WELL, k = 1 - 0.9 * Math.pow(Math.min(1, Math.max(0, up)), 0.7); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
  g.setAttribute("color", new BufferAttribute(col, 3));
  return g;
}

export function roundedFace(w: number, h: number, r: number): BufferGeometry {
  const g = new ShapeGeometry(rounded(new Shape(), SCREEN.cx, SCREEN.cy, w, h, r), 14);
  const p = g.attributes.position!, uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - SCREEN.cx) / w + 0.5, (p.getY(i) - SCREEN.cy) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

export type CaseGeometry = {
  body: BufferGeometry;
  lining: BufferGeometry;
  /** the well's floor: nothing shows through a case */
  floor: BufferGeometry;
  /** the back's plate: closes the body behind the well, so a case seen from behind is whole (a turned case is
   * never empty underneath) */
  plate: BufferGeometry;
  /** one picture plane the size of the screen (every layer in the well uses it) */
  pane: BufferGeometry;
  /** the same picture on the case's back, filling the body's opening there and facing backward: what a case shows
   * while it is turned away (the change-over), read the right way round from behind */
  rear: BufferGeometry;
  /** the glass over the well, out to the ledge */
  glass: BufferGeometry;
  /** a unit ring for the tick that answers an event */
  ring: BufferGeometry;
  dispose(): void;
};

export function buildCaseGeometry(): CaseGeometry {
  const body = bodyGeometry(), lining = liningGeometry();
  const floor = new PlaneGeometry(SCREEN.w + 2 * LEDGE, SCREEN.h + 2 * LEDGE);
  floor.translate(SCREEN.cx, SCREEN.cy, 0);
  const plate = new PlaneGeometry(SCREEN.w + 2 * (LEDGE + BEVEL) + 0.02, SCREEN.h + 2 * (LEDGE + BEVEL) + 0.02);
  plate.rotateY(Math.PI); plate.translate(SCREEN.cx, SCREEN.cy, -T / 2 + 0.0006);
  const pane = new PlaneGeometry(SCREEN.w, SCREEN.h);
  pane.translate(SCREEN.cx, SCREEN.cy, 0);
  const glass = roundedFace(GLASS.w, GLASS.h, GLASS.r);
  // the back's picture: the outline of the body's opening on its back face, a hair outside the plate and a hair inside
  // the back's own plane (the body's rim around the opening hides its edge). Turned about the screen's own middle, so
  // from behind the picture runs left to right as it does from the front
  const open = 2 * (LEDGE + BEVEL);
  const rear = roundedFace(SCREEN.w + open, SCREEN.h + open, SCREEN.r + LEDGE + BEVEL);
  rear.translate(-SCREEN.cx, 0, 0); rear.rotateY(Math.PI); rear.translate(SCREEN.cx, 0, -T / 2 + 0.0003);
  const ring = new RingGeometry(0.86, 1, 48);
  return { body, lining, floor, plate, pane, rear, glass, ring, dispose() { for (const g of [body, lining, floor, plate, pane, rear, glass, ring]) g.dispose(); } };
}
