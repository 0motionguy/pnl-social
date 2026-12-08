// The case's look, from the case kit's tokens. This repository carries PNL's own look only.
// lo / hi: the body's two halves (or its gradient's ends); onHi / dimOnHi: the chin's ink; depth: the kit's colour for the
// case's sides; slash: the lean's line; k / kInk: the tag's fill and ink on the dark screen; up: the case's own green for a gain on
// its dark screen.
export type CaseLook = { lo: string; hi: string; onLo: string; onHi: string; dimOnHi: string; depth: string; slash: string; k: string; kInk: string; up: string; split: boolean; grad?: readonly string[] };
export const CASE_UNITS = {"w":1028,"h":1320,"r":58,"bezel":24,"chin":172,"window":{"x":24,"y":24,"w":980,"h":1124,"r":44}} as const;
export const CASE_LOOKS = {
 "pnl": {
  "lo": "#002664",
  "hi": "#D80010",
  "onLo": "#FFFFFF",
  "onHi": "#FFFFFF",
  "dimOnHi": "rgba(255,255,255,.82)",
  "depth": "#00153A",
  "slash": "#FFFFFF",
  "k": "#F3F3F4",
  "kInk": "#0C0C10",
  "up": "#22C55E",
  "split": true
 }
} as const satisfies Record<string, CaseLook>;
