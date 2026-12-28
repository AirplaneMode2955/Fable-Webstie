import { test } from 'vitest';
import assert from "node:assert/strict";
import * as K from "./klondike.js";
import { rng, shuffle } from "./cribbage.js";

const all = (g) => [...g.stock, ...g.waste, ...g.tab.flatMap((t) => [...t.down, ...t.up]), ...g.found.flatMap((n, s) => Array.from({ length: n }, (_, r) => s * 13 + r))];
const whole = (g) => assert.equal(new Set(all(g)).size, 52) || assert.equal(all(g).length, 52);
const deck = (seed) => shuffle([...Array(52).keys()], rng(seed));

test("the deal", () => {
  const g = K.layout(deck(1), 1);
  assert.deepEqual(g.tab.map((t) => t.down.length), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(g.stock.length, 24);
  whole(g);
});

test("drawing one or three, and turning the waste back over in the same order", () => {
  for (const n of [1, 3]) {
    let g = K.layout(deck(2), n);
    const first = g.stock;
    g = K.drawStock(g);
    assert.equal(g.waste.length, n);
    while (g.stock.length) g = K.drawStock(g);
    assert.deepEqual(K.drawStock(g).stock, first);
  }
});

const empty = () => Array.from({ length: 7 }, () => ({ down: [], up: [] }));

test("stacking rules", () => {
  const tab = empty();
  // 9♥ on 10♠ yes, 9♠ on 10♠ no, only kings on empty columns.
  tab[0] = { down: [], up: [9] };
  tab[1] = { down: [3], up: [13 + 8, 7] }; // 9♥ with 8♠ on it
  tab[2] = { down: [], up: [8] };
  tab[3] = { down: [], up: [12] };
  const g = { draw: 1, stock: [], waste: [], found: [0, 0, 0, 0], tab, moves: 0 };
  assert.ok(K.canMove(g, 21, 0));
  assert.ok(!K.canMove(g, 8, 0));
  assert.ok(!K.canMove(g, 21, 5));
  assert.ok(K.canMove(g, 12, 5));
  assert.equal(K.bestSpot(g, 12), null); // king already on the floor stays put
  const n = K.move(g, 21, 0);
  assert.deepEqual(n.tab[0].up, [9, 21, 7]);
  assert.deepEqual(n.tab[1], { down: [], up: [3] }); // face-down card turns over
  assert.deepEqual(g.tab[0].up, [9]); // original untouched, so undo is safe
});

test("a card can come back off the foundation", () => {
  const tab = empty();
  tab[0] = { down: [], up: [2] }; // 3♠
  const g = { draw: 1, stock: [], waste: [], found: [0, 2, 0, 0], tab, moves: 0 };
  const n = K.move(g, 14, 0);
  assert.deepEqual([n.found[1], n.tab[0].up], [1, [2, 14]]);
});

test("solver solutions really win when replayed under the real rules", () => {
  for (const draw of [1, 3]) {
    let solved = 0;
    for (let s = 1; s <= 40; s++) {
      let g = K.layout(deck(s), draw);
      const path = K.solve(g, 1200);
      if (!path) continue;
      solved++;
      for (const m of path) {
        let turns = 0;
        while (!K.canMove(g, m.c, m.to) && turns++ < 60) g = K.drawStock(g);
        g = K.move(g, m.c, m.to);
        whole(g);
      }
      assert.ok(K.isWon(g));
    }
    assert.ok(solved > 8, `draw ${draw} solved ${solved}/40`);
  }
});

test("hints are legal, never loop forever, and finishing completes the game", () => {
  let wins = 0;
  for (let s = 1; s <= 60; s++) {
    let g = K.layout(deck(s), 1);
    for (let i = 0; i < 600; i++) {
      const f = K.finish(g);
      if (f) { for (const x of f) g = x.draw ? K.drawStock(g) : K.move(g, x.c, x.to); assert.ok(K.isWon(g)); wins++; break; }
      const h = K.hint(g);
      if (!h) break;
      g = h.draw ? K.drawStock(g) : K.move(g, h.c, h.to);
      assert.ok(i < 599, `seed ${s} looped`);
    }
  }
  assert.ok(wins > 5, `only ${wins} wins`);
});

test("following the hints always wins a deal that can be won", () => {
  for (const draw of [1, 3]) for (let s = 1; s <= 25; s++) {
    let g = K.newDeal(draw, true, rng(s * 7919)), memo = null, i = 0;
    for (; i < 900 && !K.isWon(g); i++) {
      memo = K.guide(g, memo);
      assert.ok(memo.sure, `draw ${draw} seed ${s} lost its way`);
      g = memo.step.draw ? K.drawStock(g) : K.move(g, memo.step.c, memo.step.to);
    }
    assert.ok(K.isWon(g));
  }
});

test("a game that is over says so", () => {
  const tab = empty();
  tab[0] = { down: [0], up: [5] }; // the ace is buried and nothing can move
  const g = { draw: 1, stock: [], waste: [], found: [0, 0, 0, 0], tab, moves: 9 };
  assert.deepEqual(K.guide(g), { step: null, sure: false });
});
