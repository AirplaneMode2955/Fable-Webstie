/* Turn one-move puzzles into short lines: my move, their best reply, my next move...
   Goes on only while there is a clearly right move to find. Raw engine output is cached,
   so the rules in `rightMoves` can change without a new search.
   Used by build.mjs. */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Chess } from 'chess.js';
import { pool, winPct } from './engine.mjs';

const CACHE = path.join(import.meta.dirname, '.cache/follow.json');
const MAX_MOVES = 4; // mine, including the first
const NODES = 1_200_000;

const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

/** [{ reply, top: [{ move, cp, mate }] }] for each of my moves after the first. */
async function follow(e, p) {
  const c = new Chess(p.fen);
  play(c, p.best[0]);
  const out = [];
  while (out.length < MAX_MOVES - 1 && !c.isGameOver()) {
    const reply = (await e.go(c.fen(), NODES))[0].pv[0];
    play(c, reply);
    if (c.isGameOver()) break;
    const top = (await e.go(c.fen(), NODES, 4)).filter(Boolean).map((t) => ({ move: t.pv[0], cp: t.cp, mate: t.mate }));
    out.push({ reply, top });
    // Three moves about as good as each other: nothing to find here, whatever the rules.
    if (top[2] && !(top[0].mate > 0) && winPct(top[0].cp) - winPct(top[2].cp) < 2) break;
    play(c, top[0].move);
  }
  return out;
}

/** The moves that count as right here, best first. Null when there is no clear answer to find. */
function rightMoves(top) {
  const moves = top.filter((t, i) => top.findIndex((o) => o.move === t.move) === i);
  const best = moves[0];
  if (moves.length < 2 || best.cp < -20) return null;
  const drop = (t) => winPct(best.cp) - winPct(t.cp);
  const ok = moves.filter((t) => (best.mate > 0 && t.mate > 0) || drop(t) <= 5);
  // The board always promotes to a queen.
  if (ok.length > 2 || ok.some((t) => /[nbr]$/.test(t.move.slice(4)))) return null;
  // Anything not accepted has to be clearly worse.
  if (moves[ok.length] && drop(moves[ok.length]) < 10) return null;
  return ok.map((t) => t.move);
}

const keyOf = (p) => `${p.id}:${p.best[0]}`;

/** Fill in `more` (the moves to find after the first) and make `line` match it. */
export async function extend(puzzles) {
  const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
  const todo = puzzles.filter((p) => !p.more && !cache[keyOf(p)]);
  const keep = async (done) => {
    todo.forEach((p, i) => { if (done[i]) cache[keyOf(p)] = done[i]; });
    await writeFile(CACHE, JSON.stringify(cache));
  };
  await keep(await pool(todo, 'follow', follow, keep));
  for (const p of puzzles) {
    if (p.more) continue;
    p.more = [];
    const c = new Chess(p.fen);
    const board = () => c.fen().split(' ').slice(0, 3).join(' ');
    const seen = new Set([board()]);
    const line = [play(c, p.best[0]).san];
    seen.add(board());
    for (const s of cache[keyOf(p)] ?? []) {
      const best = rightMoves(s.top);
      if (!best) break;
      const reply = play(c, s.reply).san;
      if (seen.has(board())) break;
      seen.add(board());
      const san = play(c, best[0]).san;
      // Going round in circles (perpetual check) stops being a puzzle.
      if (seen.has(board())) break;
      seen.add(board());
      p.more.push({ reply, best, san });
      line.push(reply, san);
    }
    if (p.more.length) p.line = line;
  }
}
