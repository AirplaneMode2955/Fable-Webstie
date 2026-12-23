/* Did a move give up material on purpose? Pure chess.js, no engine. */
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const gain = (m) => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

/** What the side to move wins by capturing on one square, with every recapture on that same square. */
function exchange(c, sq) {
  const caps = c.moves({ verbose: true }).filter((m) => m.to === sq && m.captured).sort((a, b) => VALUE[a.piece] - VALUE[b.piece]);
  if (!caps.length) return 0;
  c.move(caps[0]);
  const v = gain(caps[0]) - exchange(c, sq);
  c.undo();
  return Math.max(0, v);
}

/**
 * Captures that take the bait, biggest first. Only the square itself counts, the way a person sees
 * it: a knight that can simply be taken is on offer, even if I win a rook elsewhere right after.
 */
export function takers(c) {
  const best = new Map();
  for (const m of c.moves({ verbose: true })) {
    if (!m.captured || m.captured === 'p') continue;
    c.move(m);
    const wins = gain(m) - exchange(c, m.to);
    c.undo();
    if (wins > (best.get(m.to)?.wins ?? 0)) best.set(m.to, { move: m, wins });
  }
  return [...best.values()].sort((a, b) => b.wins - a.wins);
}

/** Points on offer after `move`, less whatever the move itself just took. */
export function offers(c, move) {
  c.move(move);
  const top = takers(c)[0]?.wins ?? 0;
  c.undo();
  return top && top - gain(move);
}

/** A sacrifice: they can take a piece and come out ahead (even a piece for two pawns), and I had a safer move. */
export function isSacrifice(c, move) {
  const points = offers(c, move);
  return points >= 1 && c.moves({ verbose: true }).some((m) => m.san !== move.san && offers(c, m) < points);
}
