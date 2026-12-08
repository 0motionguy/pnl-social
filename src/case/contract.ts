// THE CASE STACK: the contract between its parts. The object (stack*.ts) stacks and moves real PNL cases; the faces
// (paint*.ts) paint each case's layers from a real trade; the field is the ground around it; the page wires sources and
// outcomes into it. Add to this file freely; change what another part already uses only together with that part.

export type Role = "wallet" | "terminal" | "launchpad" | "exchange" | "chain" | "agent";
/** Every skin there is: based bid only as Marble; no CoinMarketCap, no Bitget. pump.fun's look is PNL's own. */
export type SkinId = "pnl" | "phantom" | "metamask" | "trust" | "gmgn" | "axiom" | "okx" | "hyperliquid" | "legend" | "gate" | "smartx" | "monad" | "aster" | "bbmarble" | "pumpfun";
export type Skin = { id: SkinId; role: Role; name: string };

/** One real trade as a case shows it. Every field comes from a real read; trades.json says which read. */
export type Trade = {
  id: string;
  handle: string;
  face: string | null;          // a URL under /faces or /case
  rank: number | null;
  board: "perps" | "pump" | "fomo";
  coin: string;
  side: "long" | "short" | "buy" | "sell";
  lev?: number;
  entry: number;
  now: number;
  liq?: number;
  pnlUsd: number;
  pnlPct: number;
  sizeUsd: number;
  /** the price path the replay draws, oldest first: [unix ms, price] */
  series: [number, number][];
  at: string;                   // ISO time of the read
  source: string;               // where it was read (a URL or a script), for PROVENANCE.md
};

/** The layers of one case, front to back. The frame is the case body; the rest is the glass inside it. */
export type Layer = "frame" | "figures" | "chart" | "header" | "screen";

/** The faces part: paints one layer of one case into a canvas, transparent where the layer is empty, at t seconds
 * into the case's replay. size() is the canvas size it wants for that layer, in pixels. */
export interface CasePainter {
  size(layer: Layer): { w: number; h: number };
  paint(layer: Layer, ctx: CanvasRenderingContext2D, skin: Skin, trade: Trade, t: number): void;
  /** where the chart's "now" ring sits at time t, in the chart layer's UV (0..1, v up), or null before it shows */
  nowUV(trade: Trade, t: number): { u: number; v: number } | null;
  /** how long one replay runs, in seconds */
  duration(trade: Trade): number;
}

type Pt = { x: number; y: number };

/** The object part. Points are CSS pixels relative to the canvas's top left. */
export interface CaseStack {
  /** the front case changed (load, cycle or drag-flip) */
  onFront(cb: (skin: Skin, trade: Trade) => void): void;
  /** the front chart's live point, projected to the screen, every frame */
  nowPoint(): Pt | null;
  /** where lines attach to the front case: the middle of its left and right edges, projected, every frame */
  anchors(): { left: Pt; right: Pt } | null;
  /** a real event arrived: the front case answers (the page calls this when a line's pulse reaches the case) */
  land(): void;
  setTheme(theme: "light" | "dark"): void;
  setVisible(visible: boolean): void;
  destroy(): void;
}

export type CaseStackOptions = {
  skins: Skin[];
  trades: Trade[];
  painter: CasePainter;
  reduced: boolean;
  theme: "light" | "dark";
  /** called once the stack has finished its opening; the page brings its words in then */
  onShow?: () => void;
};

// ---- what the object needs to know or offers beyond the first contract ----

/** The case's front, in the kit's own pixels (tokens.json `case`): the object builds its body from these. The frame
 * layer covers the whole case front (CASE.w x CASE.h, no painted depth or shadow: the thickness is real geometry); the
 * four inner layers each cover exactly the screen (the well in the body), bezel in from the top and the sides. */
export const CASE = { w: 1028, h: 1320, radius: 58, bezel: 24, chin: 172, screenRadius: 44 } as const;

/** Optional extras a painter may offer; the object works without them. */
export interface CasePainterExtras {
  /** resolves when the painter's fonts and pictures are in; the object waits for it (at most 2.5 s) before it opens */
  ready?: Promise<void>;
  /** how often a layer changes while its replay runs, in paints per second (0 = painted once per case). The object's
   * defaults: chart 30, figures 10, the rest 0. Only the front case replays. */
  rate?(layer: Layer): number;
  /** the trade's own tone for the light that runs around the screen (a CSS colour); default PNL green */
  tone?(skin: Skin, trade: Trade): string;
}

/** What the object offers beyond CaseStack. */
export interface CaseStackExtras {
  /** bring the next case forward now (a click, a key, a flick do the same) */
  next(): void;
  /** the case in front, or null before the first one is painted */
  front(): { skin: Skin; trade: Trade } | null;
  /** resolves when the opening has finished (the same moment as onShow) */
  shown: Promise<void>;
}

/** Optional extras for createCaseStack. */
export type CaseStackExtraOptions = {
  /** the largest the object may be drawn, in CSS px (the canvas may be larger; the rest stays transparent) */
  fit?: { maxW: number; maxH: number };
  /** seconds a case stays in front when its replay is shorter or longer (default: the replay plus a beat, 6 to 9 s) */
  hold?: number;
};

// ── THE FIELD (field*.ts): the ground the object stands on. Added by case-field; nothing above is changed. ──
// Every point and box is CSS px relative to the field canvas's top left (the canvas covers the hero).

export type FieldRect = { l: number; t: number; r: number; b: number };
/** A trader who sits in the ground as a face (src/data/hero.json fieldFaces). */
export type FieldFace = { handle: string; face: string; board?: string };
/** A real coin a case trades (src/case/trades.json): its ticker and its own logo, a URL under /case/coins. */
export type FieldToken = { coin: string; art: string };

/** A real, named PNL event (a call, a buy, a fill): a run of lit cells crossing the ground, its head green. */
export type FieldSignal = {
  /** the event's id: the same event always takes the same lanes */
  id: string;
  /** the trader; when their face sits in the ground the run leaves from it and the face lights */
  handle?: string;
  /** the trader's picture (a URL), when the event carries one: a trader not in the ground yet takes an empty seat for
   * as long as their event crosses (no seat empty: the event crosses without a face) */
  face?: string;
  /** where it starts when no face does (default: the hero's left edge) */
  from?: Pt;
  /** where it lands (default: the object's nearer edge, at about its middle) */
  to?: Pt;
};
/** A real print on a venue's public tape (no name): a short, quiet run along one row, left to right. */
export type FieldTick = {
  id: string;
  /** a buy's head is green, a sell's wears the page's loss colour; left out when the tape does not say (a call has
   * no side: its print is ink) */
  side?: "buy" | "sell";
  /** its size in dollars when the tape says it (a longer run); null when it does not */
  usd: number | null;
  /** the row it runs on, as a y in CSS px (a venue's row, say); default: a row picked from the id */
  y?: number;
};

export interface CaseField {
  /** resolves when the ground can draw: true with WebGL2, false when the still fallback is showing */
  ready: Promise<boolean>;
  /** the opening, once: the ground is laid outward from the object with one quiet wave. Call it when the stack shows. */
  open(): void;
  /** resolves when the run's head reaches its target (call the stack's land() then). Resolves at once when the field
   * is paused, reduced or full. */
  signal(e: FieldSignal): Promise<void>;
  tick(t: FieldTick): void;
  /** a real block landed on a chain we read: the chain under the object (one cell per slot, the newest at its right
   * end) moves on by one. Pass the slot number when the source has it: a slot that made no block then stays an empty
   * cell, and the first slot of each leader's four is drawn solid. Without it every call is the next slot. */
  block(slot?: number): void;
  /** a real price move, in basis points since the last call (+ up, - down): a ring through the halo */
  price(bps: number): void;
  /** where the faces sit now (for labels or lines the page draws itself) */
  faces(): { handle: string; x: number; y: number; r: number }[];
  /** the object, the quiet boxes or the columns moved: measure again (the field never reads layout per frame) */
  relayout(): void;
  /** the theme changed: read the colour tokens again */
  setTheme(theme: "light" | "dark"): void;
  /** the page's own switch (it also pauses by itself off screen and in a hidden tab) */
  setVisible(visible: boolean): void;
  /** called with true when the field starts drawing and false when it stops, so a feed can open and close with it */
  onRunning(cb: (running: boolean) => void): void;
  destroy(): void;
}

export type CaseFieldOptions = {
  reduced: boolean;
  /** the object's box (its drawn footprint, not its canvas); null = the middle of the hero */
  object: () => FieldRect | null;
  /** boxes the ground stays quiet behind: the headline, the buttons */
  quiet?: () => FieldRect[];
  /** boxes no face may sit on: the columns, the headline */
  keepOut?: () => FieldRect[];
  faces?: FieldFace[];
  /** real coins whose own logos may form in the ground between events; a promise when they load
   * after the field starts. The faces above take turns with them. */
  tokens?: FieldToken[] | Promise<FieldToken[]>;
  /** where the faces' elements go (default: a layer the field makes right after its canvas) */
  faceLayer?: HTMLElement;
  /** false = no chain under the object (when the page draws something of its own there); default true */
  chain?: boolean;
};

// ---- what trades.json carries beyond Trade ----

/** One of the trader's own fills on the position (a real read): when, at what price, which side, how many dollars. */
export type TradeFill = { at: number; price: number; side: "buy" | "sell"; usd: number };
/** The extra fields each row of src/case/trades.json carries, every one a real read. All
 * optional on purpose: a painter or an object must still work on a bare Trade. */
export type TradeExtras = {
  /** the position is open and the case follows it as it moves (live-feed.ts): the header says LIVE in place of the day */
  live?: boolean;
  /** the case this trade rides in */
  skin?: SkinId;
  /** the trader's display name as the board gives it (the handle is what the case shows and links) */
  name?: string;
  /** the coin's picture, a URL under /case/coins */
  art?: string | null;
  /** perps: the margin the position stands on (Hyperliquid marginUsed); pnlPct is the return on it */
  marginUsd?: number;
  /** memes: what the position is worth at the read */
  valueUsd?: number;
  /** when the position opened (unix ms), null when the open lies before the fills kept */
  openedAt?: number | null;
  /** the trader's fills on this position, oldest first */
  marks?: TradeFill[];
};
export type CaseTrade = Trade & TradeExtras;
