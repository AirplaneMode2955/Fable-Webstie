import { test } from 'vitest';
import assert from "node:assert/strict";
import { emptyStats, cleanResult, applyResult } from "./gamemath.js";

const crib = (id, over) => cleanResult({ id: "game00" + id, game: "cribbage", level: "hard", won: true, me: 121, them: 100, decisions: 40, top: 30, grade: "B", ...over });
const sol = (id, over) => cleanResult({ id: "game00" + id, game: "solitaire", draw: 1, won: true, secs: 200, moves: 120, ...over });

test("each difficulty keeps its own record, streak and top move count", () => {
  const s = [crib(1), crib(2, { them: 80 }), crib(3, { won: false, me: 60, them: 121, top: 10 }), crib(4, { level: "easy" })].reduce(applyResult, emptyStats());
  const h = s.cribbage.hard;
  assert.deepEqual([h.played, h.won, h.streak, h.best, h.skunks, h.skunked, h.top, h.decisions, h.bestTop], [3, 2, 0, 2, 1, 1, 70, 120, 75]);
  assert.equal(s.cribbage.easy.played, 1);
});

test("the same game never counts twice", () => {
  const s = [crib(1), crib(1), crib(1)].reduce(applyResult, emptyStats());
  assert.equal(s.cribbage.hard.played, 1);
});

test("best time and moves come only from wins", () => {
  const s = [sol(1), sol(2, { won: false, secs: 5, moves: 3 }), sol(3, { secs: 150, moves: 130 })].reduce(applyResult, emptyStats());
  assert.deepEqual([s.solitaire.draw1.time, s.solitaire.draw1.moves, s.solitaire.draw1.played], [150, 120, 3]);
});

test("a quit counts as a loss but not a skunk or a best", () => {
  const h = applyResult(emptyStats(), crib(1, { won: false, quit: true, me: 10, decisions: 1, top: 1 })).cribbage.hard;
  assert.deepEqual([h.played, h.won, h.skunked, h.bestTop], [1, 0, undefined, undefined]);
});

test("junk is refused", () => {
  for (const r of [null, {}, { id: "abcdefg", game: "poker" }, { id: "abcdefg", game: "solitaire", draw: 2 }, { id: "<b>", game: "solitaire", draw: 1 }]) assert.throws(() => cleanResult(r));
});
