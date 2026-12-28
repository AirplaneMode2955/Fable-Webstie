import { test } from 'vitest';
import assert from "node:assert/strict";
import * as C from "./cribbage.js";

// "5h" -> card number
const c = (s) => ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].indexOf(s.slice(0, -1)) + 13 * "shdc".indexOf(s.at(-1));
const h = (s) => s.split(" ").map(c);

test("known hands count correctly", () => {
  const cases = [
    ["5s 5h 5d Jc", "5c", 29], ["5s 5h 5d 5c", "Jh", 28], ["7s 7h 8d 8c", "9s", 24], ["4s 5h 5d 6c", "6s", 24],
    ["Ks Qh 8d 6c", "4s", 0], ["As 2s 3s 4s", "9h", 8 + 2 + 1 - 3 + 0], ["10s Jh Qd Kc", "5s", 12], ["3s 3h 3d 3c", "9s", 24],
    ["Jh 2s 4d 8c", "Qh", 1],
  ];
  for (const [hand, cut, want] of cases) {
    // A-2-3-4 suited with a 9: run 4, flush 4, and 9+4+2, 9+3+2+A = 4.
    const total = hand.startsWith("As") ? 12 : want;
    assert.equal(C.handTotal(h(hand), c(cut)), total, hand);
  }
});

test("a crib flush needs all five", () => {
  assert.equal(C.handTotal(h("2s 4s 6s 8s"), c("Kh"), false) - C.handTotal(h("2s 4s 6s 8s"), c("Kh"), true), 4);
  assert.equal(C.handTotal(h("2s 4s 6s 8s"), c("Ks"), true) - C.handTotal(h("2s 4s 6s 8s"), c("Kh"), true), 5);
});

test("the itemised count always matches the fast one, and never gives 19", () => {
  const rand = C.rng(1);
  for (let i = 0; i < 20000; i++) {
    const d = C.shuffle([...Array(52).keys()], rand);
    const crib = i % 2 === 0;
    const t = C.handTotal(d.slice(0, 4), d[4], crib);
    assert.equal(C.countHand(d.slice(0, 4), d[4], crib).total, t);
    assert.notEqual(t, 19);
  }
});

test("pegging points", () => {
  const p = (s) => C.pegPoints(h(s)).pts;
  assert.equal(p("7s 8h"), 2);
  assert.equal(p("7s 8h 9d"), 3);
  assert.equal(p("4s 6h 5d"), 5); // fifteen and a run, out of order
  assert.equal(p("5s 5h 5d"), 8); // fifteen and three of a kind
  assert.equal(p("3s 3h 3d 3c"), 12);
  assert.equal(p("4s 5h 5d 6c"), 0); // the pair breaks the run
  assert.equal(p("Ks Qh As 10d"), 2); // 31
  assert.equal(p("As 2h 3d 5c 4s"), 7); // fifteen and run of five
});

const at = (over) => ({ phase: "peg", level: "hard", dealer: 1, scores: [0, 0], back: [0, 0], hand: 1, moves: [], pile: [], count: 0, goes: [], played: [], turn: 0, cut: c("9c"), ...over });

test("go, 31 and last card", () => {
  // I play to 30, nobody can go on: one point, and the other player leads.
  let g = at({ hands: [h("10s 5s"), h("Ks")], dealt: [h("10s 5s 2s 2h 3h 3d"), h("Ks Qs Qh Qd 7h 7d")], pile: h("Kh Kd"), count: 20, played: [{ who: 1, card: c("Qs") }, { who: 1, card: c("Qh") }, { who: 1, card: c("Qd") }] });
  let n = C.play(g, 0, c("10s"));
  assert.deepEqual([n.scores[0], n.count, n.turn], [1, 0, 1]);
  // 31 pays two, not three.
  g = { ...g, hands: [h("As"), []], pile: h("Kh Kd Kc"), count: 30 };
  n = C.play(g, 0, c("As"));
  assert.deepEqual([n.scores[0], n.phase], [2, "pegged"]);
  // The very last card pays one.
  g = { ...g, pile: h("Kh"), count: 10, hands: [h("3s"), []] };
  assert.equal(C.play(g, 0, c("3s")).scores[0], 1);
  // Opponent can't play but I can: I keep going and it's recorded as their go.
  g = { ...g, pile: h("Kh Kd"), count: 20, hands: [h("7s As"), h("Ks")] };
  n = C.play(g, 0, c("7s"));
  assert.deepEqual([n.turn, n.count, n.note.goBy, n.scores[0]], [0, 27, 1, 0]);
});

test("discard grading knows the obvious throws", () => {
  const best = (s, dealer, need) => C.rankDiscards(h(s), dealer, need)[0].toss.map(C.cardName).join(" ");
  assert.equal(best("5s 5h 5d Jc 2s 9h", true), "2♠ 9♥");
  assert.equal(best("7s 8h 8d 9c Ks 2h", false), "K♠ 2♥");
  // Needing one point, any hand sure of scoring is as good as a monster.
  const r = C.rankDiscards(h("5s 5h 5d Jc 2s 9h"), false, [1, 50]);
  assert.ok(r.filter((o) => Math.abs(o.ev - r[0].ev) < 0.5).length > 3);
});

test("pegging grading: takes the win, and doesn't lead a five", () => {
  const win = at({ scores: [119, 100], hands: [h("5s 9s"), h("Ks Qs")], dealt: [h("5s 9s 2s 2h 3h 3d"), h("Ks Qs 7h 7d 6h 6d")], pile: h("Kh"), count: 10, played: [{ who: 0, card: c("2s") }, { who: 0, card: c("2h") }, { who: 1, card: c("7h") }, { who: 1, card: c("Kh") }] });
  assert.equal(C.rankPlays(win, 0)[0].card, c("5s"));
  const lead = at({ hands: [h("4s 5s 6d Kh"), h("Ks Qs 7h 8d")], dealt: [h("4s 5s 6d Kh 9h 9d"), h("Ks Qs 7h 8d 2h 2d")] });
  const r = C.rankPlays(lead, 0);
  assert.notEqual(r[0].card, c("5s"));
  assert.ok(r.find((o) => o.card === c("5s")).ev < r[0].ev - 0.3);
});

test("the grader never looks at the computer's cards", () => {
  const g = at({ hands: [h("4s 5s 6d Kh"), h("Ks Qs 7h 8d")], dealt: [h("4s 5s 6d Kh 9h 9d"), h("Ks Qs 7h 8d 2h 2d")] });
  assert.deepEqual(C.rankPlays(g, 0), C.rankPlays({ ...g, hands: [g.hands[0], h("As 2d 3c 4d")], dealt: [g.dealt[0], h("As 2d 3c 4d 7h 8d")] }, 0));
});

test("grades and top move percentage", () => {
  assert.equal(C.moveGrade(0), "A+");
  assert.equal(C.moveGrade(1), "C");
  assert.equal(C.moveGrade(9), "F");
  const r = C.report([{ kind: "discard", hand: 1, loss: 0 }, { kind: "peg", hand: 1, loss: 0.05 }, { kind: "peg", hand: 1, loss: 2 }, { kind: "discard", hand: 2, loss: 0 }]);
  assert.deepEqual([r.topPct, r.discardPct, r.pegPct, r.misses.length, r.grade], [75, 100, 50, 1, "B"]);
  assert.equal(C.report([]).topPct, null);
});

test("whole games follow the rules at every level", () => {
  for (const level of ["easy", "medium", "hard"]) for (let k = 0; k < 3; k++) {
    let g = C.newGame(level), guard = 0;
    while (g.phase !== "over" && guard++ < 2000) {
      const before = g.scores;
      if (g.phase === "discard") {
        assert.equal(new Set([...g.dealt[0], ...g.dealt[1], g.spare]).size, 13);
        g = C.discard(g, g.hands[0].slice(0, 2));
        assert.equal(new Set([...g.kept[0], ...g.kept[1], ...g.crib, g.cut]).size, 13);
      } else if (g.phase === "peg") {
        assert.ok(g.hands[g.turn].some((x) => C.canPlay(g, g.turn, x)), "whoever's turn it is can always play");
        g = C.play(g, g.turn, C.choosePlay(g, g.turn, level));
        assert.ok(g.count < 31);
      } else g = C.advance(g);
      assert.ok(g.scores[0] >= before[0] && g.scores[1] >= before[1]);
    }
    assert.equal(g.phase, "over");
    assert.equal(g.scores[g.winner], 121);
    assert.ok(g.scores[1 - g.winner] < 121);
  }
});
