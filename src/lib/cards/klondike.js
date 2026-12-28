// Klondike solitaire rules, hints and a solver for "winnable deals only".
// Cards are 0-51: rank = c % 13 (0 = ace), suit = floor(c / 13); suits are ♠♥♦♣.
import { rank, suit, shuffle } from "./cribbage.js";

export const isRed = (c) => suit(c) === 1 || suit(c) === 2;
const DECK = [...Array(52).keys()];
const last = (a) => a[a.length - 1];
const stacks = (c, on) => isRed(c) !== isRed(on) && rank(c) === rank(on) - 1;

// tab: seven columns, each { down, up }. Tops are at the end of every array.
export function layout(deck, draw) {
  let i = 0;
  const tab = [];
  for (let k = 0; k < 7; k++) { tab.push({ down: deck.slice(i, i + k), up: [deck[i + k]] }); i += k + 1; }
  return { draw, stock: deck.slice(28).reverse(), waste: [], found: [0, 0, 0, 0], tab, moves: 0 };
}

export function newDeal(draw, solvable, rand = Math.random) {
  const id = Date.now().toString(36) + Math.floor(rand() * 1e9).toString(36);
  // Most shuffles can be won, so trying a fresh one beats searching a hard one.
  for (let i = 0; solvable && i < 60; i++) {
    const g = layout(shuffle(DECK, rand), draw);
    if (solve(g, 1200)) return { ...g, id, solvable: true };
  }
  return { ...layout(shuffle(DECK, rand), draw), id, solvable: false };
}

export const isWon = (g) => g.found.every((n) => n === 13);

export function drawStock(g) {
  if (!g.stock.length) return g.waste.length ? { ...g, stock: [...g.waste].reverse(), waste: [], moves: g.moves + 1 } : g;
  const n = Math.min(g.draw, g.stock.length);
  return { ...g, stock: g.stock.slice(0, -n), waste: [...g.waste, ...g.stock.slice(-n).reverse()], moves: g.moves + 1 };
}

// Where a face-up card sits: { pile: "w" }, { pile: "f", s } or { pile: "t", k, i }.
export function find(g, c) {
  if (last(g.waste) === c) return { pile: "w" };
  if (g.found[suit(c)] === rank(c) + 1) return { pile: "f", s: suit(c) };
  for (let k = 0; k < 7; k++) { const i = g.tab[k].up.indexOf(c); if (i >= 0) return { pile: "t", k, i }; }
  return null;
}

// The card and everything lying on it.
export function lifted(g, c) {
  const at = find(g, c);
  return !at ? [] : at.pile === "t" ? g.tab[at.k].up.slice(at.i) : [c];
}

// to: "f" for the foundation, or a column number.
export function canMove(g, c, to) {
  const at = find(g, c);
  if (!at) return false;
  if (to === "f") return at.pile !== "f" && lifted(g, c).length === 1 && g.found[suit(c)] === rank(c);
  if (at.pile === "t" && at.k === to) return false;
  const col = g.tab[to];
  return col.up.length ? stacks(c, last(col.up)) : rank(c) === 12;
}

export function move(g, c, to) {
  if (!canMove(g, c, to)) throw new Error("not a legal move");
  const at = find(g, c);
  const cards = lifted(g, c);
  const n = { ...g, moves: g.moves + 1, found: [...g.found], tab: [...g.tab] };
  if (at.pile === "w") n.waste = g.waste.slice(0, -1);
  else if (at.pile === "f") n.found[at.s]--;
  else {
    let { down, up } = g.tab[at.k];
    up = up.slice(0, at.i);
    if (!up.length && down.length) { up = [last(down)]; down = down.slice(0, -1); }
    n.tab[at.k] = { down, up };
  }
  if (to === "f") n.found[suit(c)]++;
  else n.tab[to] = { down: n.tab[to].down, up: [...n.tab[to].up, ...cards] };
  return n;
}

// Tapping a card sends it to the most useful legal place, or null.
export function bestSpot(g, c) {
  if (canMove(g, c, "f")) return "f";
  const at = find(g, c);
  if (!at) return null;
  const cols = [0, 1, 2, 3, 4, 5, 6].filter((k) => canMove(g, c, k));
  const onCard = cols.find((k) => g.tab[k].up.length);
  if (onCard != null) return onCard;
  // A king already at the bottom of its column gains nothing by moving.
  if (at.pile === "t" && at.i === 0 && !g.tab[at.k].down.length) return null;
  return cols[0] ?? null;
}

/* ---------- Finish and hints ---------- */

// Once nothing is face down, play it out: the list of steps to a win, or null.
export function finish(g) {
  if (isWon(g) || g.tab.some((t) => t.down.length)) return null;
  const steps = [];
  let idle = 0;
  while (!isWon(g)) {
    const tops = [...g.tab.map((t) => last(t.up)), last(g.waste)].filter((c) => c != null);
    const c = tops.find((x) => canMove(g, x, "f"));
    if (c != null) { g = move(g, c, "f"); steps.push({ c, to: "f" }); idle = 0; continue; }
    if (++idle > 60 || (!g.stock.length && !g.waste.length)) return null;
    g = drawStock(g);
    steps.push({ draw: true });
  }
  return steps;
}

// { c, to } to play, { draw: true } to turn cards, or null when nothing helps.
export function hint(g) {
  const useful = (c, fromTalon) => {
    const at = find(g, c);
    if (!at || at.pile === "f") return null;
    const opens = at.pile === "t" && at.i === 0 && g.tab[at.k].down.length > 0;
    if (canMove(g, c, "f")) return { c, to: "f", v: opens ? 9 : rank(c) < 2 ? 8 : 5 };
    const to = bestSpot(g, c);
    if (to == null) return null;
    if (opens) return { c, to, v: 7 + g.tab[at.k].down.length / 10 };
    if (fromTalon) return { c, to, v: 4 };
    // Shifting part of a column only helps if it frees a card for the foundation,
    // and emptying a column only helps if a king is waiting for it.
    if (at.i > 0) { const under = g.tab[at.k].up[at.i - 1]; if (g.found[suit(under)] === rank(under)) return { c, to, v: 4.5 }; }
    return null;
  };
  const opts = g.tab.flatMap((t) => t.up).map((c) => useful(c, false));
  if (g.waste.length) opts.push(useful(last(g.waste), true));
  const best = opts.filter(Boolean).sort((a, b) => b.v - a.v)[0];
  if (best) return { c: best.c, to: best.to };
  // Is anything still in the stock worth turning over for?
  let s = g;
  for (let i = 0; i < 60; i++) {
    s = drawStock(s);
    const c = last(s.waste);
    if (c != null && bestSpot(s, c) != null) return { draw: true };
  }
  return null;
}

// Everything that matters to a plan except how far through the stock you are.
const shape = (g) => JSON.stringify([g.tab, g.found, [...g.stock, ...g.waste].sort((a, b) => a - b)]);

// How many times to turn the stock before (c, to) can be played, or -1 if never.
function turnsUntil(g, { c, to }) {
  for (let n = 0, s = g; n < 60; n++, s = drawStock(s)) if (canMove(s, c, to)) return n;
  return -1;
}

// A hint that knows how the game ends. Looks for a full win from here and gives
// its next step, so following hints always gets you home. `memo` is what the
// last call returned: it keeps to the same plan while you follow it.
// step is null when there is nothing left to suggest; sure is false when no
// win was found, which means "probably stuck", not proof.
export function guide(g, memo = null) {
  const key = shape(g);
  let plan = null;
  if (memo?.plan) {
    if (memo.key === key) plan = memo.plan;
    else if (memo.next === key) plan = memo.plan.slice(1);
  }
  if (!plan?.length || turnsUntil(g, plan[0]) < 0) plan = solve(g, 6000);
  if (!plan?.length) return { step: hint(g), sure: false };
  const n = turnsUntil(g, plan[0]);
  if (n < 0) return { step: hint(g), sure: false };
  let s = g;
  for (let i = 0; i < n; i++) s = drawStock(s);
  return { step: n ? { draw: true } : plan[0], sure: true, plan, key, next: shape(move(s, plan[0].c, plan[0].to)) };
}

/* ---------- Solver ---------- */

// Depth-first search with every card known. Returns the winning steps, or null
// if none turned up within `cap` positions (which doesn't prove it's unwinnable).
export function solve(start, cap = 1200) {
  const seen = new Set();
  const path = [];
  let nodes = 0;
  // Stock and waste as one list in turning order; p = how many are in the waste.
  const talon = [...start.waste, ...[...start.stock].reverse()];

  const go = (s) => {
    if (s.found.every((n) => n === 13)) return true;
    const key = s.tab.map((t) => `${t.down.length}:${t.up.join(",")}`).sort().join("|") + "/" + s.found.join() + "/" + (s.draw === 1 ? s.t.length : s.t.join() + "@" + s.p);
    if (seen.has(key) || ++nodes > cap) return false;
    seen.add(key);

    const reach = new Set();
    if (s.p > 0) reach.add(s.p - 1);
    for (let i = s.p; i < s.t.length; i += s.draw) reach.add(Math.min(i + s.draw, s.t.length) - 1);
    for (let i = 0; i < s.t.length; i += s.draw) reach.add(Math.min(i + s.draw, s.t.length) - 1);

    const opts = [];
    const fits = (c) => s.found[suit(c)] === rank(c);
    const other = (c) => (isRed(c) ? [0, 3] : [1, 2]);
    const safe = (c) => rank(c) < 2 || other(c).every((x) => s.found[x] >= rank(c));
    for (let k = 0; k < 7; k++) {
      const { down, up } = s.tab[k];
      if (!up.length) continue;
      const top = last(up);
      if (fits(top)) opts.push({ v: safe(top) ? 100 : up.length === 1 && down.length ? 60 : 30, c: top, k, i: up.length - 1, to: "f" });
      for (let i = 0; i < up.length; i++) {
        const frees = i > 0 && fits(up[i - 1]);
        if (i > 0 && !frees) continue;
        for (let j = 0, empty = false; j < 7; j++) {
          if (j === k) continue;
          const on = last(s.tab[j].up);
          if (on == null) {
            if (empty || rank(up[i]) !== 12 || !down.length || i > 0) continue;
            empty = true;
          } else if (!stacks(up[i], on)) continue;
          opts.push({ v: i > 0 ? 25 : down.length ? 50 + down.length : 15, c: up[i], k, i, to: j });
        }
      }
    }
    for (const x of reach) {
      const c = s.t[x];
      if (fits(c)) opts.push({ v: safe(c) && s.draw === 1 ? 90 : 28, c, x, to: "f" });
      for (let j = 0, empty = false; j < 7; j++) {
        const on = last(s.tab[j].up);
        if (on == null) { if (empty || rank(c) !== 12) continue; empty = true; } else if (!stacks(c, on)) continue;
        opts.push({ v: 20 + (on == null ? 10 : 0), c, x, to: j });
      }
    }
    opts.sort((a, b) => b.v - a.v);
    for (const o of opts[0]?.v >= 90 ? opts.slice(0, 1) : opts) {
      const n = { draw: s.draw, t: s.t, p: s.p, found: [...s.found], tab: [...s.tab] };
      let cards = [o.c];
      if (o.x != null) { n.t = s.t.filter((_, i) => i !== o.x); n.p = o.x; } else {
        let { down, up } = s.tab[o.k];
        cards = up.slice(o.i); up = up.slice(0, o.i);
        if (!up.length && down.length) { up = [last(down)]; down = down.slice(0, -1); }
        n.tab[o.k] = { down, up };
      }
      if (o.to === "f") n.found[suit(o.c)]++;
      else n.tab[o.to] = { down: n.tab[o.to].down, up: [...n.tab[o.to].up, ...cards] };
      path.push({ c: o.c, to: o.to });
      if (go(n)) return true;
      path.pop();
      if (nodes > cap) return false;
    }
    return false;
  };
  return go({ draw: start.draw, t: talon, p: start.waste.length, found: start.found, tab: start.tab }) ? path : null;
}
