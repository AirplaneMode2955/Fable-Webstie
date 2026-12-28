// Everything the end-of-game screen shows, worked out from the game's log.
// Index 0 is you, 1 is the computer, same as the rest of the game.
import { handTotal, countHand, report } from "./cribbage.js";

const DECK = [...Array(52).keys()];
const sum = (l) => l.reduce((n, x) => n + x, 0);
const avg = (l) => (l.length ? sum(l) / l.length : null);
const both = (f) => [0, 1].map(f);

// Which row of the scoring table a scoring piece belongs to.
export const KINDS = ["Fifteens", "Pairs", "Runs", "Thirty-ones", "Goes and last cards", "Flushes", "Nobs", "Jack turned up"];
export function kindOf(label) {
  const l = label.toLowerCase();
  if (l === "fifteen") return 0;
  if (l === "pair" || l.endsWith("of a kind")) return 1;
  if (l.startsWith("run")) return 2;
  if (l === "thirty-one") return 3;
  if (l === "go" || l === "last card") return 4;
  if (l === "flush") return 5;
  return l === "nobs" ? 6 : 7;
}

// The average this hand would make over every cut that player couldn't see.
const expected = (keep, six) => avg(DECK.filter((c) => !six.includes(c)).map((c) => handTotal(keep, c)));

// The best average the six dealt cards could have made.
function dealt(six) {
  let best = 0;
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) best = Math.max(best, expected(six.filter((_, k) => k !== i && k !== j), six));
  return best;
}

// null for a game that was started before games kept a log.
export function summary(g) {
  if (!g.log) return null;
  const counted = (who, kind) => g.log.filter((e) => e.who === who && e.kind === kind);
  const pts = (l) => sum(l.map((e) => e.pts));
  const past = (n) => g.past.find((p) => p.hand === n);

  const sides = both((who) => {
    const hands = counted(who, "hand"), cribs = counted(who, "crib"), pegs = counted(who, "peg");
    const top = (l) => l.reduce((b, e) => (!b || e.raw > b.raw ? e : b), null);
    const show = (e) => {
      if (!e || !e.raw) return null;
      const p = past(e.hand), cards = e.kind === "crib" ? p.crib : p.kept[who];
      return { hand: e.hand, pts: e.raw, cards, cut: p.cut, parts: countHand(cards, p.cut, e.kind === "crib").parts.length };
    };
    const kinds = KINDS.map(() => 0);
    // The last score of a game can be cut short at 121, so credit pieces only up to what counted.
    for (const e of g.log) if (e.who === who) {
      let left = e.pts;
      for (const [label, n] of e.parts) { const k = Math.min(n, left); kinds[kindOf(label)] += k; left -= k; }
    }
    const best = top(pegs);
    return {
      total: g.scores[who], hands: pts(hands), cribs: pts(cribs), pegging: pts(pegs), jacks: pts(counted(who, "jack")),
      handCount: hands.length, cribCount: cribs.length, handRaw: sum(hands.map((e) => e.raw)), cribRaw: sum(cribs.map((e) => e.raw)),
      avgHand: avg(hands.map((e) => e.raw)), avgCrib: avg(cribs.map((e) => e.raw)), avgPeg: pts(pegs) / g.past.length,
      bestHand: show(top(hands)), bestCrib: show(top(cribs)), bestPlay: best ? { hand: best.hand, pts: best.raw, text: best.parts.map((p) => p[0]).join(" + ") } : null,
      big: hands.filter((e) => e.raw >= 12).length, blank: hands.filter((e) => !e.raw).length,
      dealing: pts(g.log.filter((e) => e.who === who && e.dealer === who)), away: pts(g.log.filter((e) => e.who === who && e.dealer !== who)),
      kinds,
      deal: avg(g.past.map((p) => dealt(p.dealt[who]))),
      cutLuck: sum(hands.map((e) => { const p = past(e.hand); return e.raw - expected(p.kept[who], p.dealt[who]); })),
      moves: report(who ? g.theirs : g.moves),
    };
  });

  // The race, one score at a time.
  const lead = [{ n: 0, hand: 0 }, { n: 0, hand: 0 }];
  let changes = 0, ahead = null;
  for (const e of g.log) {
    const d = e.scores[0] - e.scores[1];
    if (!d) continue;
    const who = d > 0 ? 0 : 1;
    if (ahead !== null && who !== ahead) changes++;
    ahead = who;
    if (Math.abs(d) > lead[who].n) lead[who] = { n: Math.abs(d), hand: e.hand };
  }
  const rows = g.past.map((p) => {
    const l = g.log.filter((e) => e.hand === p.hand);
    const by = (who, ...kinds) => pts(l.filter((e) => e.who === who && kinds.includes(e.kind)));
    return { hand: p.hand, dealer: p.dealer, peg: both((w) => by(w, "peg", "jack")), show: both((w) => by(w, "hand")), crib: both((w) => by(w, "crib")), got: both((w) => pts(l.filter((e) => e.who === w))) };
  });
  let at = [0, 0];
  for (const r of rows) { at = both((w) => at[w] + r.got[w]); r.scores = at; }
  return {
    sides, rows, changes, lead,
    wonHands: both((w) => rows.filter((r) => r.got[w] > r.got[1 - w]).length),
    ledHands: both((w) => rows.filter((r) => r.scores[w] > r.scores[1 - w]).length),
    comeback: lead[1 - g.winner]?.n || 0, // how far behind the winner ever was
  };
}

// The few numbers worth keeping forever, small enough to store with the result.
export function totals(s) {
  return s && s.sides.map((x) => ({ hands: x.handCount, handPts: x.handRaw, cribs: x.cribCount, cribPts: x.cribRaw, deals: s.rows.length, peg: x.pegging, high: Math.max(x.bestHand?.pts || 0, x.bestCrib?.pts || 0) }));
}
