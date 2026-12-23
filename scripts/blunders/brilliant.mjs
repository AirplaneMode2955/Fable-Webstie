/* Find the brilliant moves in my Chess.com games and write src/lib/brilliant/puzzles.json.
   See README.md. Usage: node fetch.mjs && node brilliant.mjs */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Chess } from 'chess.js';
import { clear, pool, solve, winPct } from './engine.mjs';
import { givesUp, isSacrifice, takers } from './sacrifice.mjs';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '.cache/games');
const CACHE = path.join(HERE, '.cache/brilliant.json');
const IDEAS = path.join(HERE, 'ideas.json');
const OUT = path.join(HERE, '../../src/lib/brilliant/puzzles.json');

const QUICK = 400_000; // is this sacrifice anywhere near the best move?
const DEEP = 1_500_000; // careful look at the ones that are

const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];

function sans(fen, moves) {
  const c = new Chess(fen);
  return moves.map((m) => c.move(uci(m)).san);
}

/** A suggested puzzle line: my sacrifice, them taking it if that leaves me one clear move, and so on. */
async function lineFor(e, m) {
  const c = new Chess(m.after);
  let best = [m.lan];
  for (const { move } of takers(c)) {
    const d = new Chess(move.after);
    const top = (await e.go(d.fen(), DEEP / 2, 2)).filter(Boolean);
    if (!top.length || !clear(top, d.moves().length)) continue;
    const spots = [m.before, move.after].map((f) => f.split(' ').slice(0, 4).join(' '));
    const rest = await solve(e, d.fen(), top[0].pv[0], 2, spots);
    if (rest.length + 2 > best.length) best = [m.lan, move.lan, ...rest];
  }
  return best.length > 1 ? best : solve(e, m.before, m.lan);
}

async function study(e, g) {
  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return []; }
  const mine = g.white.username.toLowerCase() === ME ? 'w' : 'b';
  const [me, opp] = mine === 'w' ? [g.white, g.black] : [g.black, g.white];
  const moves = c.history({ verbose: true });
  const out = [];
  for (const [i, m] of moves.entries()) {
    if (m.color !== mine || i < 4 || /[nbr]/.test(m.promotion ?? '')) continue;
    const at = new Chess(m.before);
    if (!isSacrifice(at, m)) continue;
    const near = (top) => {
      const hit = top.find((t) => t.pv[0] === m.lan);
      return hit && winPct(top[0].cp) - winPct(hit.cp);
    };
    // Look at the position after my move too, because a quick look from before it can miss a sacrifice.
    const best = (await e.go(m.before, QUICK))[0];
    const reply = (await e.go(m.after, QUICK))[0];
    if (reply && winPct(best.cp) - (100 - winPct(reply.cp)) > 12) continue;
    const top = (await e.go(m.before, DEEP, 5)).filter(Boolean);
    if (!(near(top) <= 3)) continue; // the best move, or as good as
    const hit = top.find((t) => t.pv[0] === m.lan);
    const rest = top.filter((t) => t !== hit);
    const chance = winPct(hit.cp);
    if (chance < 50 || !rest.length) continue;
    // Not brilliant if I was winning easily without it.
    if (winPct(rest[0].cp) > 95) continue;
    // Moves about as good don't cost a try, but there can't be a crowd of them.
    const also = rest.filter((t) => chance - winPct(t.cp) <= 5 && !(hit.mate > 0 && !(t.mate > 0)));
    if (also.length > 1) continue;
    const line = await lineFor(e, m);
    out.push({
      id: `${g.url.split('/').pop()}-${i}`,
      fen: m.before,
      prev: { fen: moves[i - 1].before, move: moves[i - 1].lan, san: moves[i - 1].san },
      also: also.map((t) => t.pv[0]),
      line: sans(m.before, line),
      mateIn: hit.mate > 0 ? hit.mate : null,
      game: moves.slice(i, i + 9).map((x) => x.san),
      chance: [Math.round(chance), Math.round(winPct(rest[0].cp))],
      result: me.result === 'win' ? 'won' : DRAWS.includes(me.result) ? 'drew' : 'lost',
      movesLeft: Math.ceil((moves.length - i - 1) / 2),
      ratings: [me.rating, opp.rating],
      speed: g.time_class,
      date: new Date(g.end_time * 1000).toISOString().slice(0, 10),
      url: g.url,
      // For writing the idea; not published.
      notes: { points: givesUp(at, m), engine: sans(m.before, hit.pv.slice(0, 9)).join(' '), next: sans(m.before, rest[0].pv.slice(0, 5)).join(' ') },
    });
  }
  return out;
}

/** ideas.json has the final say on the line, because the best "prove it" moves are a human call. */
function withIdea(p, { line, ...why }) {
  const c = new Chess(p.fen);
  const moves = line.split(' ').map((san) => c.move(san).san); // throws if it isn't legal
  if (moves[0] !== p.game[0]) throw new Error(`${p.id}: the line has to start with ${p.game[0]}`);
  return { ...p, line: moves, why };
}

const games = [];
for (const f of (await readdir(GAMES)).filter((f) => /^\d{4}-\d\d\.json$/.test(f)).sort()) {
  for (const g of JSON.parse(await readFile(path.join(GAMES, f), 'utf8')).games ?? []) {
    if (g.rules === 'chess' && g.pgn) games.push(g);
  }
}
const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
const fresh = games.filter((g) => !cache[g.url]);
console.log(`${games.length} games, ${fresh.length} new`);
async function keep(done) {
  fresh.forEach((g, i) => { if (done[i]) cache[g.url] = done[i]; });
  await writeFile(CACHE, JSON.stringify(cache));
}
await keep(await pool(fresh, 'games', study, keep));

// Published puzzles stay put; new ones go on the end, once somebody has written the idea behind them.
const ideas = JSON.parse(await readFile(IDEAS, 'utf8').catch(() => '{}'));
const all = games.flatMap((g) => cache[g.url] ?? []);
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '[]'));
const seen = new Set(old.map((p) => p.id));
const added = [];
for (const { notes, ...p } of all.filter((p) => !seen.has(p.id))) {
  if (ideas[p.id] === null) continue; // looked at, not good enough
  if (ideas[p.id]) added.push(withIdea(p, ideas[p.id]));
  else console.log(`\nneeds an idea: ${JSON.stringify({ ...p, prev: p.prev.san, notes }, null, 1)}`);
}
const list = [...old.map((p) => (ideas[p.id] ? withIdea(p, ideas[p.id]) : p)), ...added];
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, '[\n' + list.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`${old.length} kept, ${added.length} added -> ${path.relative(process.cwd(), OUT)}`);
