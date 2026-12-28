import { test } from "vitest";
import assert from "node:assert/strict";
import * as C from "./cribbage.js";
import { summary, totals } from "./cribstats.js";
import { emptyStats, cleanResult, applyResult } from "./gamemath.js";

function finish(level) {
  let g = C.newGame(level), guard = 0;
  while (g.phase !== "over" && guard++ < 2000) {
    if (g.phase === "discard") g = C.discard(g, g.hands[0].slice(0, 2));
    else if (g.phase === "peg") g = C.play(g, g.turn, g.turn ? C.choosePlay(g, 1, level) : g.hands[0].find((c) => C.canPlay(g, 0, c)));
    else g = C.advance(g);
  }
  return g;
}
const add = (l) => l.reduce((n, x) => n + x, 0);

test("every point in a game is accounted for, both players, every way it is split", () => {
  for (const level of ["easy", "medium", "hard"]) for (let k = 0; k < 2; k++) {
    const g = finish(level), s = summary(g);
    for (const w of [0, 1]) {
      const x = s.sides[w];
      assert.equal(x.hands + x.cribs + x.pegging + x.jacks, g.scores[w]);
      assert.equal(x.dealing + x.away, g.scores[w]);
      assert.equal(add(x.kinds), g.scores[w]);
      assert.equal(add(s.rows.map((r) => r.got[w])), g.scores[w]);
      assert.equal(add(s.rows.map((r) => r.peg[w] + r.show[w] + r.crib[w])), g.scores[w]);
    }
    assert.deepEqual(s.rows.at(-1).scores, g.scores);
    assert.equal(s.rows.length, g.hand);
    assert.ok(s.lead[g.winner].n >= g.scores[g.winner] - g.scores[1 - g.winner]);
    if (level === "hard") assert.equal(s.sides[1].moves.topPct, 100);
  }
});

test("best hand shows the cards that made it", () => {
  const s = summary(finish("medium"));
  for (const x of s.sides) if (x.bestHand) assert.equal(C.handTotal(x.bestHand.cards, x.bestHand.cut), x.bestHand.pts);
  for (const x of s.sides) if (x.bestCrib) assert.equal(C.handTotal(x.bestCrib.cards, x.bestCrib.cut, true), x.bestCrib.pts);
});

test("a game saved before the log existed still finishes, without the full stats", () => {
  let g = C.newGame("easy");
  for (const k of ["log", "past", "theirs"]) delete g[k];
  let guard = 0;
  while (g.phase !== "over" && guard++ < 2000) {
    if (g.phase === "discard") g = C.discard(g, g.hands[0].slice(0, 2));
    else if (g.phase === "peg") g = C.play(g, g.turn, C.choosePlay(g, g.turn, "easy"));
    else g = C.advance(g);
  }
  assert.equal(g.phase, "over");
  assert.equal(summary(g), null);
  assert.equal(totals(null), null);
});

test("all-time numbers add up across games and leave old records alone", () => {
  const old = { ...emptyStats(), cribbage: { easy: { played: 5, won: 3, streak: 0, best: 2, top: 50, decisions: 100 } } };
  const games = [finish("easy"), finish("easy")];
  const s = games.reduce((st, g, i) => applyResult(st, cleanResult({ id: "testgame" + i, game: "cribbage", level: "easy", won: g.winner === 0, me: g.scores[0], them: g.scores[1], decisions: 1, top: 1, detail: totals(summary(g)) })), old).cribbage.easy;
  assert.equal(s.played, 7);
  assert.equal(s.full.games, 2);
  assert.equal(s.full.me, games[0].scores[0] + games[1].scores[0]);
  assert.equal(s.full.sides[1].deals, games[0].hand + games[1].hand);
});
