// HOW THE STACK MOVES: its curves, its springs and where a case sits. No library drives the object: everything is a
// function of the stack's own clock, which stands still when the stack is off screen, so a pose is always exact for
// the frame being drawn (the page's lines read anchors() from the same clock).

/** A cubic-bezier easing as a function (the page's own two curves, tokens.css). */
function bezier(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t: number) => ((ax * t + bx) * t + cx) * t, Y = (t: number) => ((ay * t + by) * t + cy) * t;
  const dX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let t = p;
    for (let i = 0; i < 6; i++) { const d = dX(t); if (Math.abs(d) < 1e-6) break; t -= (X(t) - p) / d; }
    t = Math.min(1, Math.max(0, t));
    // Newton can stall on the steep start of these curves: finish by halving
    let lo = 0, hi = 1;
    for (let i = 0; i < 12 && Math.abs(X(t) - p) > 1e-5; i++) { if (X(t) < p) lo = t; else hi = t; t = (lo + hi) / 2; }
    return Y(t);
  };
}
/** arriving, leaving, answering: fast first, long settle */
export const easeOut = bezier(0.23, 1, 0.32, 1);
/** moving from one place on screen to another: a mass that starts and stops */
export const easeInOut = bezier(0.77, 0, 0.175, 1);
/** the softer in-out for long moves (the rig's turn at the opening) */
export const easeDrawer = bezier(0.32, 0.72, 0, 1);
/** a held object turning in place: starts and stops at rest, its top speed only 1.6x its mean (easings.net
 *  easeInOutSine). The strong in-out reads as creep, whip, stop on the keyed case's 1.2 s turn */
export const easeTurn = bezier(0.37, 0, 0.63, 1);

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before a, 1 after a + d */
export const span = (t: number, a: number, d: number) => clamp01((t - a) / d);
/** a pulse that rises and falls once over p = 0..1 */
export const pulse = (p: number) => { const s = Math.sin(Math.PI * clamp01(p)); return s * s; };

/** A damped spring on one number: it carries velocity, so a new target mid-flight never jumps. */
export class Spring {
  v = 0;
  constructor(public x = 0, public target = 0, private k = 120, private c = 20) {}
  step(dt: number): number {
    // two half steps keep it stable at 30 fps
    for (let i = 0; i < 2; i++) { const h = dt / 2; this.v += ((this.target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
  get resting(): boolean { return Math.abs(this.v) < 1e-4 && Math.abs(this.target - this.x) < 1e-4; }
}

/** Where a case is: position, turn (radians) and size, in the rig's space. */
export type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number };
export const pose = (p: Partial<Pose> = {}): Pose => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, ...p });
export function mix(a: Pose, b: Pose, t: number, out: Pose = pose()): Pose {
  out.x = lerp(a.x, b.x, t); out.y = lerp(a.y, b.y, t); out.z = lerp(a.z, b.z, t);
  out.rx = lerp(a.rx, b.rx, t); out.ry = lerp(a.ry, b.ry, t); out.rz = lerp(a.rz, b.rz, t);
  out.s = lerp(a.s, b.s, t);
  return out;
}

/**
 * The queue. The cases stand on one line that runs away to a vanishing point up and behind the front case; each one
 * further back is smaller by the rule of real perspective (equal steps along the line), so the row reads as a long
 * queue although it is short. The front case stands a little clear of the rest.
 */
export const VANISH = { x: -0.2, y: 1.02, z: -3.9 } as const;
/** the last riding slot is this fraction of the way to the vanishing point */
const REACH = 0.5;
/** the gap between the front case and the second, in slots */
const LEAD = 1.35;
export function slot(i: number, riding: number): Pose {
  if (i <= 0) return pose();
  const steps = riding - 2 + LEAD, at = i - 1 + LEAD;
  const k = REACH / (1 - REACH) / steps; // scale = 1 / (1 + k * at), so the last slot is 1 - REACH
  const s = 1 / (1 + k * at), f = 1 - s;
  return pose({ x: VANISH.x * f, y: VANISH.y * f, z: VANISH.z * f, s, ry: 0.012 * at });
}
/** where a new case waits before it joins the back of the queue: one step further on, sunk behind the last */
export function wing(riding: number): Pose {
  const last = slot(riding - 1, riding), over = slot(riding, riding + 1);
  return pose({ x: last.x + 0.05, y: last.y - 0.1 * last.s, z: over.z - 0.1, s: last.s * 0.84, ry: last.ry });
}

/** The rig at rest: turned so the queue trails away to the left, seen from a little above. */
export const REST = { yaw: 0.44, pitch: 0.12 } as const;
