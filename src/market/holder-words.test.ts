// What "The coin since the trade" says for a holders read: offline, no page.
//
//   npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { holderWords } from "./holder-words.ts";
import type { HolderRead } from "./coingecko.ts";

const BUY = Date.parse("2026-12-08T19:19:57Z");
const read = (over: Partial<HolderRead> = {}): HolderRead => ({
  mint: "6GmAFSYs4gk3FDao5FzzySQpPZaWsa4rUJHacpMpUNgx", holders: 50_479, top10Pct: 18.5, score: 48.5,
  mintAuthority: null, freezeAuthority: null, then: { count: 50_780, at: BUY + 154_000 }, at: BUY + 9 * 3_600_000, ...over,
});

test("a count near the buy reads as the change since the buy, toned by its sign", () => {
  const w = holderWords(read(), BUY)!;
  assert.equal(w.holders, "50,479");
  assert.equal(w.change, "−301 since the buy");
  assert.equal(w.changeTone, "down");
  assert.equal(holderWords(read({ then: { count: 50_000, at: BUY } }), BUY)!.changeTone, "up");
  assert.equal(holderWords(read({ then: { count: 50_479, at: BUY } }), BUY)!.changeTone, null);
});

test("a count far from the buy names its own day, and no chart reads as now", () => {
  assert.equal(holderWords(read({ then: { count: 40_000, at: Date.parse("2026-12-02T05:00:00Z") } }), BUY)!.change, "+10,479 since 2 Dec");
  assert.equal(holderWords(read({ then: null }), BUY)!.change, "now");
});

test("the authority sentence states only what CoinGecko states, and a held authority is a warning", () => {
  assert.equal(holderWords(read(), BUY)!.authority, "");
  assert.match(holderWords(read({ mintAuthority: "renounced", freezeAuthority: "renounced" }), BUY)!.authority, /renounced/);
  const held = holderWords(read({ mintAuthority: "held", freezeAuthority: "renounced" }), BUY)!;
  assert.equal(held.authority, "Someone can still mint more of it.");
  assert.equal(held.authorityTone, "down");
});

test("a top-10 share over 40 % of the supply is a warning; a read with nothing to say is no block", () => {
  assert.equal(holderWords(read({ top10Pct: 45.9 }), BUY)!.top10Tone, "down");
  assert.equal(holderWords(read({ top10Pct: 40 }), BUY)!.top10Tone, null);
  assert.equal(holderWords(read({ top10Pct: 61.2 }), BUY)!.top10Tone, "down");
  assert.equal(holderWords(read({ top10Pct: 61.2 }), BUY)!.top10, "61.2%");
  assert.equal(holderWords(read({ holders: null, top10Pct: null, score: null }), BUY), null);
});
