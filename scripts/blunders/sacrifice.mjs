/* Did a move give up material on purpose? Pure chess.js, no engine. */
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Material `color` is ahead by, in points. */
export function material(c, color) {
  let n = 0;
  for (const p of c.board().flat()) if (p) n += VALUE[p.type] * (p.color === color ? 1 : -1);
  return n;
}

const gain = (m) => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

/** Best material result for the side to move using captures only, stopping whenever it likes. */
function trade(c, alpha, beta, depth) {
  let best = 0;
  if (best >= beta || depth === 0) return best;
  alpha = Math.max(alpha, best);
  const caps = c.moves({ verbose: true }).filter((m) => gain(m) > 0)
    .sort((a, b) => gain(b) - VALUE[b.piece] / 10 - (gain(a) - VALUE[a.piece] / 10));
  for (const m of caps) {
    c.move(m);
    const g = gain(m);
    const v = g - trade(c, g - beta, g - alpha, depth - 1);
    c.undo();
    if (v > best) best = v;
    if (best >= beta) break;
    alpha = Math.max(alpha, best);
  }
  return best;
}

/** Points I end up down by after `move` if they take what's on offer. 0 or less: nothing was given up. */
export function givesUp(c, move) {
  c.move(move);
  const lost = trade(c, -99, 99, 6) - gain(move);
  c.undo();
  return lost;
}

/** Captures that take the bait, biggest first: they win material even after trades are played out. */
export function takers(c) {
  return c.moves({ verbose: true }).filter((m) => m.captured && m.captured !== 'p').map((m) => {
    c.move(m);
    const wins = gain(m) - trade(c, -99, 99, 6);
    c.undo();
    return { move: m, wins };
  }).filter((t) => t.wins >= 1).sort((a, b) => b.wins - a.wins);
}

/**
 * A sacrifice: they can take a piece and come out ahead (even a piece for two pawns), and I had
 * another move that kept everything.
 */
export function isSacrifice(c, move) {
  if (givesUp(c, move) < 1) return false;
  c.move(move);
  const bait = takers(c).length > 0;
  c.undo();
  return bait && c.moves({ verbose: true }).some((m) => m.san !== move.san && givesUp(c, m) <= 0);
}
