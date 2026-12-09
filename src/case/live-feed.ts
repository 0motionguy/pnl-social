// A PERPS CASE, LIVE: while the trader still holds the position the case shows, the case follows it as it moves,
// instead of replaying it. Hyperliquid's own public reads, from the viewer's browser (both answer any origin): the
// position from `clearinghouseState` every POSITION_MS, and the coin's mark price as it moves (the `activeAssetCtx`
// stream, the price Hyperliquid itself values the position at). Nothing is sent but the wallet's public address.
//
// What the case shows is the position as Hyperliquid states it: profit = size x (mark - entry), its return on the margin
// the position stands on (entry value / leverage, Hyperliquid's return on equity), its size at the mark. A position that
// is gone, flipped to the other side, or on another coin leaves the case as the trade it was: the replay. Whether the
// position is still held is told to `held` (true or false, each time it changes), so the page never calls a closed
// position live; a read that fails tells nothing.
import type { LiveNow } from "./keyed";

const INFO = "https://api.hyperliquid.xyz/info";
const WS = "wss://api.hyperliquid.xyz/ws";
const POSITION_MS = 15_000;
/** at most this many repaints a second: the mark moves many times a second, the figures need not */
const PAINT_MS = 500;

type Position = { szi: number; entry: number; lev: number };
export type PerpsFollow = { wallet: string; coin: string; side: "long" | "short" };

/** The position as Hyperliquid states it; null when the wallet does not hold it, undefined when the read failed. */
async function position(f: PerpsFollow, signal: AbortSignal): Promise<Position | null | undefined> {
  const r = await fetch(INFO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "clearinghouseState", user: f.wallet }), signal });
  if (!r.ok) return undefined;
  const d = (await r.json()) as { assetPositions?: { position: { coin: string; szi: string; entryPx: string; leverage: { value: number } } }[] };
  const p = d.assetPositions?.find((a) => a.position.coin === f.coin)?.position;
  if (!p) return null;
  const szi = Number(p.szi), entry = Number(p.entryPx), lev = Number(p.leverage?.value);
  // the case's own side only: a short the case shows is followed while it is a short
  if (!Number.isFinite(szi) || szi === 0 || (szi > 0) !== (f.side === "long") || !(entry > 0) || !(lev > 0)) return null;
  return { szi, entry, lev };
}

const stand = (p: Position, mark: number, at: number): LiveNow => {
  const pnlUsd = p.szi * (mark - p.entry), margin = (Math.abs(p.szi) * p.entry) / p.lev;
  return { now: mark, pnlUsd, pnlPct: (pnlUsd / margin) * 100, sizeUsd: Math.abs(p.szi) * mark, at };
};

/** Follow the position; `show` gets the present at most every PAINT_MS. Returns the stop. */
export function followPerps(f: PerpsFollow, show: (n: LiveNow) => void, held?: (open: boolean) => void): () => void {
  const ctl = new AbortController();
  let pos: Position | null = null, mark = 0, painted = 0, timer = 0, ws: WebSocket | null = null, again = 0, told: boolean | null = null;
  const paint = () => {
    if (!pos || !(mark > 0)) return;
    const at = Date.now();
    if (at - painted < PAINT_MS) { if (!timer) timer = window.setTimeout(() => { timer = 0; paint(); }, PAINT_MS - (at - painted)); return; }
    painted = at; show(stand(pos, mark, at));
  };
  const read = () => position(f, ctl.signal).then((p) => {
    if (p === undefined) return;
    pos = p;
    if (told !== (p !== null)) { told = p !== null; held?.(told); }
    paint();
  }, () => {});
  const open = () => {
    if (ctl.signal.aborted) return;
    ws = new WebSocket(WS);
    ws.onopen = () => ws?.send(JSON.stringify({ method: "subscribe", subscription: { type: "activeAssetCtx", coin: f.coin } }));
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(String(e.data)) as { channel?: string; data?: { coin?: string; ctx?: { markPx?: string } } };
        if (m.channel !== "activeAssetCtx" || m.data?.coin !== f.coin) return;
        const px = Number(m.data.ctx?.markPx);
        if (px > 0) { mark = px; paint(); }
      } catch { /* a frame that is not one: skipped */ }
    };
    // a dropped stream comes back after a pause; the position read keeps going meanwhile
    ws.onclose = () => { ws = null; if (!ctl.signal.aborted) again = window.setTimeout(open, 3_000); };
  };
  void read();
  const every = window.setInterval(read, POSITION_MS);
  open();
  return () => { ctl.abort(); clearInterval(every); clearTimeout(timer); clearTimeout(again); ws?.close(); };
}
