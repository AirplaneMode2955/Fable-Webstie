// Cribbage rules, computer player and move grading. Pure functions, no React.
// Cards are 0-51: rank = c % 13 (0 = ace), suit = floor(c / 13).
// Player 0 is you, player 1 is the computer.
import { MY_CRIB, THEIR_CRIB } from "./cribtable.js";

export const WIN = 121;
export const LEVELS = ["easy", "medium", "hard"];
export const rank = (c) => c % 13;
export const suit = (c) => Math.floor(c / 13);
export const value = (c) => Math.min(rank(c) + 1, 10);
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const rankName = (c) => RANKS[rank(c)];
export const cardName = (c) => rankName(c) + "♠♥♦♣"[suit(c)];
const sum = (a) => a.reduce((n, x) => n + x, 0);

/* ---------- Random ---------- */

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(cards, rand = Math.random) {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const DECK = [...Array(52).keys()];

/* ---------- Counting a hand ---------- */

// Fast total, used thousands of times per decision.
export function handTotal(four, cut, crib = false) {
  const all = [four[0], four[1], four[2], four[3], cut];
  let pts = 0;
  for (let m = 3; m < 32; m++) {
    let t = 0;
    for (let i = 0; i < 5; i++) if (m & (1 << i)) t += Math.min((all[i] % 13) + 1, 10);
    if (t === 15) pts += 2;
  }
  const n = new Array(14).fill(0);
  for (const c of all) n[c % 13]++;
  let len = 0, mult = 1;
  for (let r = 0; r < 14; r++) {
    pts += n[r] * (n[r] - 1);
    if (n[r]) { len++; mult *= n[r]; } else { if (len >= 3) pts += len * mult; len = 0; mult = 1; }
  }
  const s = suit(four[0]);
  if (suit(four[1]) === s && suit(four[2]) === s && suit(four[3]) === s) {
    if (suit(cut) === s) pts += 5; else if (!crib) pts += 4;
  }
  for (const c of four) if (rank(c) === 10 && suit(c) === suit(cut)) pts += 1;
  return pts;
}

// Same count with every scoring piece listed, for showing on screen.
export function countHand(four, cut, crib = false) {
  const all = [...four, cut];
  const parts = [];
  for (let m = 3; m < 32; m++) {
    const cards = all.filter((_, i) => m & (1 << i));
    if (sum(cards.map(value)) === 15) parts.push({ label: "Fifteen", pts: 2, cards });
  }
  const groups = [...Array(13).keys()].map((r) => all.filter((c) => rank(c) === r));
  for (const g of groups) if (g.length > 1) parts.push({ label: ["", "", "Pair", "Three of a kind", "Four of a kind"][g.length], pts: g.length * (g.length - 1), cards: g });
  for (let r = 0; r < 13; r++) {
    if (!groups[r].length || (r && groups[r - 1].length)) continue;
    let e = r;
    while (e < 13 && groups[e].length) e++;
    if (e - r < 3) continue;
    let runs = [[]];
    for (let k = r; k < e; k++) runs = runs.flatMap((x) => groups[k].map((c) => [...x, c]));
    for (const cards of runs) parts.push({ label: `Run of ${e - r}`, pts: e - r, cards });
  }
  if (four.every((c) => suit(c) === suit(four[0]))) {
    if (suit(cut) === suit(four[0])) parts.push({ label: "Flush", pts: 5, cards: all });
    else if (!crib) parts.push({ label: "Flush", pts: 4, cards: four });
  }
  for (const c of four) if (rank(c) === 10 && suit(c) === suit(cut)) parts.push({ label: "Nobs", pts: 1, cards: [c] });
  return { total: sum(parts.map((p) => p.pts)), parts };
}

/* ---------- Choosing what goes to the crib ---------- */

// Every way to throw two cards, best first. ev = average hand over all 46 cuts,
// plus the average crib if it's yours, minus it if it isn't. Points past what
// either side needs to win count for nothing.
export function rankDiscards(six, isDealer, need = [WIN, WIN]) {
  const rest = DECK.filter((c) => !six.includes(c));
  const table = isDealer ? MY_CRIB : THEIR_CRIB;
  const out = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const keep = six.filter((_, k) => k !== i && k !== j);
    const crib = table[rank(six[i])][rank(six[j])];
    let t = 0;
    for (const cut of rest) {
      const h = Math.min(handTotal(keep, cut), need[0]);
      // The other player counts their crib last, so it can't hurt once you're out.
      t += h + (isDealer ? Math.min(crib, need[0] - h) : h >= need[0] ? 0 : -Math.min(crib, need[1]));
    }
    out.push({ toss: [six[i], six[j]], keep, ev: t / rest.length });
  }
  return out.sort((a, b) => b.ev - a.ev);
}

/* ---------- Pegging ---------- */

// Points for the last card in `pile` (cards since the count last reset).
// Fifteen, thirty-one, pairs and runs; go and last card are handled by the game.
export function pegPoints(pile) {
  const n = pile.length;
  const count = sum(pile.map(value));
  const parts = [];
  if (count === 15) parts.push({ label: "fifteen", pts: 2 });
  if (count === 31) parts.push({ label: "thirty-one", pts: 2 });
  let same = 1;
  while (same < n && rank(pile[n - 1 - same]) === rank(pile[n - 1])) same++;
  if (same > 1) parts.push({ label: ["", "", "pair", "three of a kind", "four of a kind"][Math.min(same, 4)], pts: same * (same - 1) });
  for (let len = n; len >= 3; len--) {
    const r = pile.slice(n - len).map(rank).sort((a, b) => a - b);
    if (r.every((x, i) => !i || x === r[i - 1] + 1)) { parts.push({ label: `run of ${len}`, pts: len }); break; }
  }
  return { pts: sum(parts.map((p) => p.pts)), parts };
}

// Perfect play from here with both hands known. Returns (player 0 - player 1).
// need = points each side needs to win; winning outright is worth a big bonus.
const WON = 30;
function solvePeg(hands, turn, pile, count, need, a, b) {
  const me = hands[turn];
  let best = turn === 0 ? -Infinity : Infinity;
  let seen = 0;
  for (let i = 0; i < me.length; i++) {
    const c = me[i];
    if (count + value(c) > 31 || seen & (1 << rank(c))) continue;
    seen |= 1 << rank(c);
    const v = afterPlay(hands, turn, i, pile, count, need, a, b);
    if (turn === 0) { if (v > best) best = v; if (best > a) a = best; } else { if (v < best) best = v; if (best < b) b = best; }
    if (a >= b) break;
  }
  return best;
}

function afterPlay(hands, turn, i, pile, count, need, a, b) {
  const c = hands[turn][i];
  const mine = hands[turn].filter((_, k) => k !== i);
  const h = turn === 0 ? [mine, hands[1]] : [hands[0], mine];
  const other = 1 - turn;
  let p = [...pile, c];
  let n = count + value(c);
  let pts = pegPoints(p).pts;
  const fits = (cards) => cards.some((x) => n + value(x) <= 31);
  let next = other;
  const done = !h[0].length && !h[1].length;
  if (n === 31 || (!fits(h[other]) && !fits(mine))) {
    if (n !== 31) pts += 1;
    p = []; n = 0;
    next = h[other].length ? other : turn;
  } else if (!fits(h[other])) next = turn;
  const sign = turn === 0 ? 1 : -1;
  if (pts >= need[turn]) return sign * (need[turn] + WON);
  if (done) return sign * pts;
  const left = turn === 0 ? [need[0] - pts, need[1]] : [need[0], need[1] - pts];
  return sign * pts + solvePeg(h, next, p, n, left, a - sign * pts, b - sign * pts);
}

// Hands the other player could be holding: deal them six, let them keep the
// sensible four, and drop any that clash with what they've played or passed on.
function guessHands({ unseen, theirPlayed, left, theyDeal, maxValue }, rand, n) {
  const out = [];
  const table = theyDeal ? MY_CRIB : THEIR_CRIB;
  const pool = [...unseen];
  const extra = 6 - theirPlayed.length;
  for (let tries = 0; tries < n * 40 && out.length < n; tries++) {
    for (let i = 0; i < extra; i++) {
      const j = i + Math.floor(rand() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const six = [...theirPlayed, ...pool.slice(0, extra)];
    let best = null, bv = -Infinity;
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const keep = six.filter((_, k) => k !== i && k !== j);
      const crib = table[rank(six[i])][rank(six[j])];
      const v = handTotal(keep, pool[extra]) + (theyDeal ? crib : -crib);
      if (v > bv) { bv = v; best = keep; }
    }
    if (!theirPlayed.every((c) => best.includes(c))) continue;
    const held = best.filter((c) => !theirPlayed.includes(c));
    if (held.some((c) => value(c) < maxValue)) continue;
    out.push(held);
  }
  // Odd hands: fall back to any cards that fit what we know.
  const ok = unseen.filter((c) => value(c) >= maxValue);
  while (out.length < Math.min(n, 40)) out.push(shuffle(ok.length >= left ? ok : unseen, rand).slice(0, left));
  return out;
}

// Every legal card for `who`, best first, by average net points for the rest of
// the pegging. Only uses what that player can actually see.
// Choosing a card and then grading it asks the same question twice, so keep the answer.
const answers = new WeakMap();
export function rankPlays(g, who) {
  const had = answers.get(g);
  if (had?.who === who) return had.ranked;
  const ranked = workOutPlays(g, who, 120);
  answers.set(g, { who, ranked });
  return ranked;
}

function workOutPlays(g, who, samples) {
  const mine = g.hands[who];
  const legal = mine.filter((c) => g.count + value(c) <= 31);
  if (legal.length < 2) return legal.map((card) => ({ card, ev: 0 }));
  const opp = 1 - who;
  const known = new Set([...g.dealt[who], g.cut, ...g.played.map((p) => p.card)]);
  const theirPlayed = g.played.filter((p) => p.who === opp).map((p) => p.card);
  const left = 4 - theirPlayed.length;
  const passes = g.goes.filter((x) => x.who === opp).map((x) => 32 - x.count);
  const seed = g.played.reduce((s, p) => (s * 53 + p.card + 1) >>> 0, mine.reduce((s, c) => (s * 53 + c + 1) >>> 0, g.cut + 1));
  const guesses = left ? guessHands({
    unseen: DECK.filter((c) => !known.has(c)), theirPlayed, left, theyDeal: g.dealer === opp, maxValue: Math.max(0, ...passes),
  }, rng(seed), samples) : [[]];
  const need = [WIN - g.scores[who], WIN - g.scores[opp]];
  const out = [];
  for (const card of legal) {
    const twin = out.find((o) => rank(o.card) === rank(card));
    if (twin) { out.push({ card, ev: twin.ev }); continue; }
    let t = 0;
    for (const held of guesses) t += afterPlay([mine, held], 0, mine.indexOf(card), g.pile, g.count, need, -Infinity, Infinity);
    out.push({ card, ev: t / guesses.length });
  }
  return out.sort((a, b) => b.ev - a.ev);
}

/* ---------- Grades ---------- */

const TOP = 0.1; // this close to the best option counts as a top move
const at = (loss, steps) => ["A+", "A", "B", "C", "D"][steps.findIndex((s) => loss <= s)] || "F";
export const moveGrade = (loss) => at(loss, [TOP, 0.35, 0.8, 1.5, 2.5]);
export const isTop = (m) => m.loss <= TOP;
// Points given away across one whole hand (or per hand, for a game).
export const handGrade = (loss) => at(loss, [0.2, 0.6, 1.2, 2, 3]);

// moves: every graded choice in a game. Forced plays are never in the list.
export function report(moves) {
  const pct = (l) => (l.length ? Math.round((100 * l.filter(isTop).length) / l.length) : null);
  const hands = new Set(moves.map((m) => m.hand)).size;
  const lost = sum(moves.map((m) => m.loss));
  return {
    decisions: moves.length,
    top: moves.filter(isTop).length,
    topPct: pct(moves),
    discardPct: pct(moves.filter((m) => m.kind === "discard")),
    pegPct: pct(moves.filter((m) => m.kind === "peg")),
    lost: Math.round(lost * 10) / 10,
    grade: hands ? handGrade(lost / hands) : null,
    misses: moves.filter((m) => !isTop(m)).sort((a, b) => b.loss - a.loss).slice(0, 3),
  };
}

/* ---------- The game ---------- */

export function newGame(level, rand = Math.random) {
  let a, b;
  do { [a, b] = shuffle(DECK, rand); } while (rank(a) === rank(b));
  const dealer = rank(a) < rank(b) ? 0 : 1;
  const id = Date.now().toString(36) + Math.floor(rand() * 1e9).toString(36);
  return deal({ id, level, scores: [0, 0], back: [0, 0], hand: 0, moves: [], theirs: [], log: [], past: [], dealer, cutForDeal: [a, b] }, rand);
}

export function deal(g, rand = Math.random) {
  const d = shuffle(DECK, rand);
  const hands = [d.slice(0, 6), d.slice(6, 12)].map((h) => h.sort((x, y) => rank(x) - rank(y) || x - y));
  return {
    ...g, hand: g.hand + 1, phase: "discard", dealt: hands, hands, kept: [null, null], crib: [], cut: null, spare: d[12],
    played: [], pile: [], count: 0, goes: [], turn: 1 - g.dealer, note: null, step: 0,
  };
}

function addPoints(g, who, pts) {
  if (!pts || g.phase === "over") return g;
  const scores = [...g.scores], back = [...g.back];
  back[who] = scores[who];
  scores[who] = Math.min(WIN, scores[who] + pts);
  const n = { ...g, scores, back };
  return scores[who] >= WIN ? { ...n, phase: "over", winner: who } : n;
}

// Note a score for the end-of-game stats: what counted (pts) and what it was worth (raw).
function logged(before, n, who, kind, raw, parts) {
  if (!before.log) return n; // started before games kept a log
  return { ...n, log: [...before.log, { hand: before.hand, dealer: before.dealer, who, kind, raw, pts: n.scores[who] - before.scores[who], parts, scores: n.scores }] };
}

// Throw both players' cards, turn the starter, start pegging.
export function discard(g, toss) {
  const need = [WIN - g.scores[0], WIN - g.scores[1]];
  const ranked = rankDiscards(g.hands[0], g.dealer === 0, need);
  const mine = ranked.find((o) => o.toss.every((c) => toss.includes(c)));
  if (!mine || toss.length !== 2) throw new Error("pick two cards from your hand");
  const move = { kind: "discard", hand: g.hand, dealer: g.dealer === 0, chose: mine.toss, best: ranked[0].toss, from: g.hands[0], loss: ranked[0].ev - mine.ev };
  const theirs = chooseDiscard(g.hands[1], g.dealer === 1, g.level, [need[1], need[0]]);
  const kept = [mine.keep, g.hands[1].filter((c) => !theirs.includes(c))];
  let n = { ...g, moves: [...g.moves, move], kept, hands: kept, crib: [...mine.toss, ...theirs], cut: g.spare, phase: "peg", note: null };
  if (g.log) {
    const all = rankDiscards(g.hands[1], g.dealer === 1, [need[1], need[0]]);
    const his = all.find((o) => o.toss.every((c) => theirs.includes(c)));
    n.theirs = [...g.theirs, { kind: "discard", hand: g.hand, dealer: g.dealer === 1, chose: his.toss, best: all[0].toss, from: g.hands[1], loss: all[0].ev - his.ev }];
    n.past = [...g.past, { hand: g.hand, dealer: g.dealer, dealt: g.dealt, kept, crib: n.crib, cut: n.cut }];
  }
  if (rank(n.cut) === 10) {
    n.note = { who: g.dealer, pts: 2, text: "Jack turned up" };
    n = logged(n, addPoints(n, g.dealer, 2), g.dealer, "jack", 2, [["Jack turned up", 2]]);
  }
  return n;
}

export const canPlay = (g, who, c) => g.phase === "peg" && g.turn === who && g.hands[who].includes(c) && g.count + value(c) <= 31;

export function play(g, who, card) {
  if (!canPlay(g, who, card)) throw new Error("that card can't be played");
  const key = who ? "theirs" : "moves";
  let moves = g[key];
  if (moves) {
    const ranked = rankPlays(g, who);
    // A choice between equal ranks isn't a choice.
    if (new Set(ranked.map((o) => rank(o.card))).size > 1) {
      moves = [...moves, { kind: "peg", hand: g.hand, count: g.count, chose: [card], best: [ranked[0].card], loss: ranked[0].ev - ranked.find((o) => o.card === card).ev }];
    }
  }
  const hands = g.hands.map((h, i) => (i === who ? h.filter((c) => c !== card) : h));
  const other = 1 - who;
  let pile = [...g.pile, card];
  let count = g.count + value(card);
  const scored = pegPoints(pile);
  const labels = scored.parts.map((p) => p.label);
  const parts = scored.parts.map((p) => [p.label, p.pts]);
  let pts = scored.pts;
  const fits = (i) => hands[i].some((c) => count + value(c) <= 31);
  const goes = [...g.goes];
  const done = !hands[0].length && !hands[1].length;
  let turn = other;
  let goBy = null;
  const shown = count;
  if (count === 31 || (!fits(0) && !fits(1))) {
    if (count !== 31) {
      pts += 1;
      labels.push(done ? "last card" : "go");
      parts.push([labels.at(-1), 1]);
      for (const i of [0, 1]) if (hands[i].length) goes.push({ who: i, count });
    }
    pile = []; count = 0;
    turn = hands[other].length ? other : who;
  } else if (!fits(other)) {
    turn = who;
    if (hands[other].length) { goes.push({ who: other, count }); goBy = other; }
  }
  const n = {
    ...g, [key]: moves, hands, pile, count, goes, turn,
    played: [...g.played, { who, card, end: !pile.length }],
    note: { who, pts, text: labels.join(" + "), count: shown, goBy },
    phase: done ? "pegged" : "peg",
  };
  return pts ? logged(n, addPoints(n, who, pts), who, "peg", pts, parts) : n;
}

// Counting order: other player's hand, dealer's hand, dealer's crib.
export function showing(g, step = g.step) {
  const who = step === 0 ? 1 - g.dealer : g.dealer;
  const crib = step === 2;
  const cards = crib ? g.crib : g.kept[who];
  return { who, crib, cards, ...countHand(cards, g.cut, crib) };
}

// Move from pegging to counting, through the three counts, to the hand report.
export function advance(g, rand = Math.random) {
  if (g.phase === "pegged") return score({ ...g, phase: "show", step: 0, note: null });
  if (g.phase === "show") return g.step < 2 ? score({ ...g, step: g.step + 1 }) : { ...g, phase: "graded" };
  if (g.phase === "graded") return deal({ ...g, dealer: 1 - g.dealer }, rand);
  return g;
}
const score = (g) => { const s = showing(g); return logged(g, addPoints(g, s.who, s.total), s.who, s.crib ? "crib" : "hand", s.total, s.parts.map((p) => [p.label, p.pts])); };

/* ---------- Computer player ---------- */

const pick = (l) => l[Math.floor(Math.random() * l.length)];

export function chooseDiscard(six, isDealer, level, need) {
  const ranked = rankDiscards(six, isDealer, need);
  const fuzz = { easy: 7, medium: 2.2, hard: 0 }[level];
  return ranked.map((o) => ({ ...o, ev: o.ev + (Math.random() - 0.5) * 2 * fuzz })).sort((a, b) => b.ev - a.ev)[0].toss;
}

export function choosePlay(g, who, level) {
  const legal = g.hands[who].filter((c) => g.count + value(c) <= 31);
  if (legal.length < 2) return legal[0];
  if (level === "hard") return rankPlays(g, who)[0].card;
  if (level === "easy" && Math.random() < 0.6) return pick(legal);
  // Take the points on offer; medium also avoids leaving an easy 15 or 31.
  const worth = (c) => {
    const n = g.count + value(c);
    let v = pegPoints([...g.pile, c]).pts;
    if (level === "medium") v -= n === 5 || n === 21 ? 1 : 0, v += n < 15 ? value(c) / 100 : 0;
    return v + Math.random() * 0.01;
  };
  return legal.map((c) => [worth(c), c]).sort((a, b) => b[0] - a[0])[0][1];
}
