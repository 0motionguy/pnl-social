// THE LIGHT IN THE GLASS. A case's screen sits under a pane of real glass, and this is what makes it read as one:
//
//   the rim    the pane's cut edge is a narrow bevel. It mirrors the studio (so the top and the right edge, which look
//              at the key, carry a hairline of light and the others almost none) and it brightens toward a grazing
//              view the way glass does (Fresnel), so it answers when the stack is turned.
//   the beam   one thin bar of light that crosses the pane from left to right, leaning the way the kit's own slash
//              leans. It is seen twice, as light through glass is: a fine glint on the surface, and the light itself
//              further in, where it lands on the sheets in the well. A deeper sheet is reached later (the light goes
//              in at a slant), its colours have parted a little more (red leads, blue trails), and near the pane's
//              rim the bar hooks back, where the glass is thicker and bends it. Where the light lands the trade
//              brightens: the figures, the line and the names light up as it passes and the dark bed lifts.
//   the wake   at the opening the screen has no light of its own yet: only what the beam has passed is on, so the
//              light is seen switching the screen on through the glass.
//
// Nothing here runs on a timer of its own. The stack sends a beam when a case is dealt (the opening's light reaches
// it), when a case lands in front, and when an event lands on it (stack.ts); between those the beam's strength is
// zero and the shader skips its work. A beam is four numbers in one uniform: no texture is redrawn for it and no
// object is made per frame.
//
// Also here, because it is the same kind of work (what a material does with light it cannot resolve): the lacquer's
// own edges at a distance, calmLacquer() and softness().
import { Color, ShaderChunk, Vector4, type MeshBasicMaterial, type MeshPhysicalMaterial } from "three";
import { GLASS, SCREEN } from "./stack-geometry";

const f = (n: number) => n.toFixed(5);

/** The beam leans as the kit's slash does (paint.ts frame(): the lean rises 0.249 of the case's height). */
const LEAN = Math.atan(0.249);
const NX = Math.cos(LEAN), NY = -Math.sin(LEAN);
/** Where the beam starts and ends, measured across itself from the screen's middle: just outside the pane's top left
 * corner (it is on the rim the frame it is sent) to past the bottom right one. */
const FROM = -0.64, TO = 0.76;
/** How far the light has moved sideways by the time it is one unit deep: it enters at a slant. */
const SLOPE = 0.42;

/** One pane's light. `beam` and `tint` are the uniforms themselves, shared by the pane and the sheets under it. */
export type GlassLight = {
  /** x: where the beam is; y: its strength; z: the wake (1 = only what the beam has passed is lit); w: the rim */
  beam: { value: Vector4 };
  tint: { value: Color };
  t0: number; dur: number; peak: number; wake: boolean; live: boolean;
};
export function glassLight(): GlassLight {
  return { beam: { value: new Vector4(FROM, 0, 0, 1) }, tint: { value: new Color(1, 1, 1) }, t0: 0, dur: 1, peak: 0, wake: false, live: false };
}
/** Send a beam across the pane: it starts at t0 on the stack's clock and takes dur seconds. */
export function sendBeam(l: GlassLight, t0: number, dur: number, peak: number, wake: boolean) {
  l.t0 = t0; l.dur = dur; l.peak = peak; l.wake = wake; l.live = true;
  l.beam.value.x = FROM; l.beam.value.y = 0; l.beam.value.z = wake ? 1 : 0;
}
/** No beam, the whole screen lit (a pane that changes hands starts clean). */
export function clearBeam(l: GlassLight) { l.live = false; l.beam.value.y = 0; l.beam.value.z = 0; }
const ramp = (v: number) => { const x = v < 0 ? 0 : v > 1 ? 1 : v; return x * x * (3 - 2 * x); };
/** The beam at this moment of the stack's clock. It is fastest as it enters (it answers at once) and slows across the
 * pane; it comes up over its first twelfth and goes over its last quarter. */
export function runBeam(l: GlassLight, clock: number) {
  if (!l.live) return;
  const p = (clock - l.t0) / l.dur, u = l.beam.value;
  if (p >= 1) { clearBeam(l); return; }
  if (p <= 0) return;
  const q = 1 - p;
  u.x = FROM + (TO - FROM) * (0.45 * p + 0.55 * (1 - q * q));
  u.y = l.peak * ramp(p / 0.08) * ramp(q / 0.24);
}

// ---- the shaders: additions to three's own materials (the lacquer, the env reflection, the blending stay theirs) ----
type Shader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };
type Edit = [stage: "vertexShader" | "fragmentShader", anchor: string, text: string, where: "before" | "after" | "instead"];
/** Applies every edit, or none: a three whose shaders no longer carry an anchor keeps its plain material. */
function patch(shader: Shader, edits: Edit[]): boolean {
  for (const [stage, anchor] of edits) if (!shader[stage].includes(anchor)) return false;
  for (const [stage, anchor, text, where] of edits) {
    const put = where === "before" ? `${text}\n${anchor}` : where === "after" ? `${anchor}\n${text}` : text;
    shader[stage] = shader[stage].replace(anchor, () => put); // as a function: the text is taken as written
  }
  return true;
}

const PARS = /* glsl */ `
uniform vec4 uBeam;
uniform vec3 uBeamTint;
varying vec2 vLit;
const vec2 PNL_ACROSS = vec2( ${f(NX)}, ${f(NY)} );
const vec2 PNL_ALONG = vec2( ${f(-NY)}, ${f(NX)} );
const vec2 PNL_MID = vec2( ${f(SCREEN.cx)}, ${f(SCREEN.cy)} );
const float PNL_SKIRT = 0.075;
`;

/** A sheet in the well takes the light that came through the glass. `deep` is how far under the glass it hangs. */
export function lightSheet(mat: MeshBasicMaterial, l: GlassLight, deep: number) {
  const depth = { value: deep };
  mat.onBeforeCompile = (shader) => {
    const ok = patch(shader, [
      ["vertexShader", "#include <common>", "varying vec2 vLit;", "before"],
      ["vertexShader", "#include <begin_vertex>", "vLit = position.xy;", "after"],
      ["fragmentShader", "#include <common>", `${PARS}
uniform float uBeamDeep;
const vec2 PNL_HALF = vec2( ${f(SCREEN.w / 2)}, ${f(SCREEN.h / 2)} );`, "after"],
      ["fragmentShader", "#include <opaque_fragment>", /* glsl */ `
if ( uBeam.y > 0.0 || uBeam.z > 0.0 ) {
	vec2 lq = vLit - PNL_MID;
	// the pane is thicker toward its rim and bends the light there: the bar hooks back at its two ends
	float inset = max( min( PNL_HALF.x - abs( lq.x ), PNL_HALF.y - abs( lq.y ) ), 0.0 );
	float ls = dot( lq, PNL_ACROSS ) - uBeam.x - uBeamDeep * ${f(SLOPE)} + 0.012 * exp( - inset / 0.03 );
	// the further the light went through glass, the further its colours have parted
	float parted = 0.0012 + uBeamDeep * 0.03;
	// glass is never perfectly even: the light is laid in threads along the bar (a caustic), mostly in its skirt
	float along = dot( lq, PNL_ALONG );
	float threads = 0.6 + 0.4 * sin( along * 41.0 + ls * 26.0 + uBeam.x * 7.0 ) * sin( along * 17.0 - uBeam.x * 5.0 );
	vec3 lx = vec3( ls + parted, ls, ls - parted );
	vec3 la = lx / 0.011, lb = lx / PNL_SKIRT;
	// the bar is a lamp's length, not a ruled line: full where it comes from (above), fading down the pane
	float taper = 0.4 + 0.6 * smoothstep( - 0.55, 0.45, along );
	vec3 lightIn = ( ( 0.8 + 0.2 * threads ) * exp( - la * la ) + 0.3 * threads * exp( - lb * lb ) ) * ( uBeam.y * taper );
	// the wake: only what the beam has passed is on
	float lit = mix( 1.0, smoothstep( - 0.015, 0.09, - ls ), uBeam.z );
	outgoingLight = ( outgoingLight * ( 1.0 + 1.5 * lightIn ) + uBeamTint * lightIn * ( 0.07 * diffuseColor.a ) ) * lit;
	diffuseColor.a *= lit;
}`, "before"],
    ]);
    if (ok) { shader.uniforms["uBeam"] = l.beam; shader.uniforms["uBeamTint"] = l.tint; shader.uniforms["uBeamDeep"] = depth; }
  };
  mat.customProgramCacheKey = () => "pnl-sheet-light";
}

/** The pane itself: its lit rim, and the beam's glint on its surface. `pane` is the outline the rim is drawn on: the
 * hero's pane (GLASS over the SCREEN) unless a taller one is given (the keyed case's pane runs on to its well's lip). */
export function lightGlass(mat: MeshPhysicalMaterial, l: GlassLight, pane: { cx: number; cy: number; w: number; h: number; r: number } = { cx: SCREEN.cx, cy: SCREEN.cy, w: GLASS.w, h: GLASS.h, r: GLASS.r }) {
  const own = pane.cx !== SCREEN.cx || pane.cy !== SCREEN.cy || pane.w !== GLASS.w || pane.h !== GLASS.h || pane.r !== GLASS.r;
  mat.onBeforeCompile = (shader) => {
    const ok = patch(shader, [
      ["vertexShader", "#include <common>", "varying vec2 vLit;\nvarying vec3 vRimX;\nvarying vec3 vRimY;", "before"],
      ["vertexShader", "#include <begin_vertex>", "vLit = position.xy;\nvRimX = normalize( normalMatrix * vec3( 1.0, 0.0, 0.0 ) );\nvRimY = normalize( normalMatrix * vec3( 0.0, 1.0, 0.0 ) );", "after"],
      ["fragmentShader", "#include <common>", `${PARS}
varying vec3 vRimX;
varying vec3 vRimY;
const vec2 PNL_PANE_MID = vec2( ${f(pane.cx)}, ${f(pane.cy)} );
const vec2 PNL_PANE = vec2( ${f(pane.w / 2)}, ${f(pane.h / 2)} );
const float PNL_PANE_R = ${f(pane.r)};`, "after"],
      // the rim: the pane's own outline as a distance (0 on its cut edge, negative inside), a bevel of about two
      // pixels inside it whose normal leans outward, and a rougher polish there so the line it mirrors is a soft one
      ["fragmentShader", "#include <normal_fragment_begin>", /* glsl */ `
vec2 gq = vLit - PNL_MID;
vec2 gp = vLit - PNL_PANE_MID;
vec2 gk = abs( gp ) - PNL_PANE + PNL_PANE_R;
float gd = length( max( gk, 0.0 ) ) + min( max( gk.x, gk.y ), 0.0 ) - PNL_PANE_R;
vec2 gout = ( gk.x > 0.0 && gk.y > 0.0 ) ? normalize( gk ) : ( gk.x > gk.y ? vec2( 1.0, 0.0 ) : vec2( 0.0, 1.0 ) );
gout *= vec2( gp.x < 0.0 ? - 1.0 : 1.0, gp.y < 0.0 ? - 1.0 : 1.0 );
float gw = max( 0.0075, 1.5 * fwidth( gd ) );
float rim = smoothstep( - gw, - 0.3 * gw, gd ) * uBeam.w;
normal = normalize( normal + ( vRimX * gout.x + vRimY * gout.y ) * ( 0.85 * rim ) );
roughnessFactor = mix( roughnessFactor, 0.42, rim );`, "after"],
      ["fragmentShader", "#include <opaque_fragment>", /* glsl */ `
// glass mirrors more the flatter it is seen: 1 at the stack's rest, rising as it is turned
float fresnel = min( 3.0, 25.0 * ( 0.04 + 0.96 * pow( 1.0 - saturate( dot( nonPerturbedNormal, normalize( vViewPosition ) ) ), 5.0 ) ) );
// the rim's own hairline, brightest on the edges that look at the key (up and to the right)
outgoingLight += vec3( 0.045 ) * rim * fresnel * ( 0.35 + 0.65 * saturate( 0.5 + 0.5 * dot( gout, vec2( 0.6, 0.8 ) ) ) );
if ( uBeam.y > 0.0 ) {
	float gs = dot( gq, PNL_ACROSS ) - uBeam.x;
	float ga = gs / 0.0065, gb = gs / PNL_SKIRT, gc = gs / 0.03;
	// the glint on the surface: a fine line in a faint band, a lamp's length (it fades down the pane, as the light
	// under it does); and the rim lighting up where the bar enters and leaves the pane
	float glint = exp( - ga * ga );
	float taper = 0.4 + 0.6 * smoothstep( - 0.55, 0.45, dot( gq, PNL_ALONG ) );
	outgoingLight += uBeamTint * ( ( 0.3 * glint + 0.03 * exp( - gc * gc ) ) * fresnel * taper + rim * ( 0.3 * exp( - gb * gb ) + 0.9 * glint ) ) * uBeam.y;
}`, "before"],
    ]);
    if (ok) { shader.uniforms["uBeam"] = l.beam; shader.uniforms["uBeamTint"] = l.tint; }
  };
  mat.customProgramCacheKey = () => (own ? `pnl-glass-light:${f(pane.cy)}:${f(pane.h)}` : "pnl-glass-light");
}

// ---- the lacquer at a distance ----
// What shimmered on the far cases at one device pixel per CSS pixel: their rims and top edges are one to three pixels
// across there, and two things in them changed from frame to frame as a case moved.
//   1. Each rim is a round-over of many slivers, each thinner than a pixel. With multisampling a sliver is shaded once
//      per pixel it touches, at the pixel's middle, which usually lies outside it: the normal is then read off the
//      sliver's plane far beyond its edge and points anywhere, so the rim sparkles. `centroid` makes the normal be read
//      inside the sliver.
//   2. A clear coat this polished mirrors the softboxes as lines thinner than a pixel. A line that thin is caught by a
//      sample in one frame and missed in the next. softness() below widens the polish as a case gets small on screen,
//      so the line becomes a band the pixels can hold (a lens does the same to a far object: it loses the fine detail
//      first).
// Neither costs a draw, a pass or a pixel more.
const V_NORMAL = "varying vec3 vNormal;";
export function calmLacquer(mat: MeshPhysicalMaterial) {
  const pv = ShaderChunk.normal_pars_vertex, pf = ShaderChunk.normal_pars_fragment;
  mat.onBeforeCompile = (shader) => {
    if (!pv.includes(V_NORMAL) || !pf.includes(V_NORMAL)) return;
    patch(shader, [
      ["vertexShader", "#include <normal_pars_vertex>", pv.replace(V_NORMAL, `centroid ${V_NORMAL}`), "instead"],
      ["fragmentShader", "#include <normal_pars_fragment>", pf.replace(V_NORMAL, `centroid ${V_NORMAL}`), "instead"],
    ]);
  };
  mat.customProgramCacheKey = () => "pnl-lacquer-centroid";
}
/** How much a case's polish is widened, 0 to 1, from its width on screen in device pixels: nothing from 260 px up
 * (the front case at 1x is 272; its rim is three pixels and holds its highlight), all of it at 120 px. */
export function softness(px: number): number { return ramp((260 - px) / 140); }
