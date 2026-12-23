/* Find the brilliant moves in my Chess.com games and write src/lib/brilliant/puzzles.json.
   See README.md. Usage: node fetch.mjs && node brilliant.mjs */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Chess } from 'chess.js';
import { pool, winPct } from './engine.mjs';
import { isSacrifice, offers, takers } from './sacrifice.mjs';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '.cache/games');
const CACHE = path.join(HERE, '.cache/brilliant.json');
const IDEAS = path.join(HERE, 'ideas.json');
const OUT = path.join(HERE, '../../src/lib/brilliant/puzzles.json');

const NODES = 700_000;

const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];

function sans(fen, moves) {
  const c = new Chess(fen);
  return moves.map((m) => c.move(uci(m)).san);
}

const ideas = JSON.parse(await readFile(IDEAS, 'utf8').catch(() => '{}'));

async function study(e, g) {
  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return []; }
  const mine = g.white.username.toLowerCase() === ME ? 'w' : 'b';
  const [me, opp] = mine === 'w' ? [g.white, g.black] : [g.black, g.white];
  const moves = c.history({ verbose: true });
  const out = [];
  for (const [i, m] of moves.entries()) {
    if (m.color !== mine || i < 4 || /[nbr]/.test(m.promotion ?? '')) continue;
    const id = `${g.url.split('/').pop()}-${i}`;
    // A hand-written idea overrides the rule, for moves like a check that leaves my queen hanging.
    if (!ideas[id] && !isSacrifice(new Chess(m.before), m)) continue;
    const reply = (await e.go(m.after, NODES))[0];
    const chance = 100 - winPct(reply.cp);
    if (chance < 45) continue;
    const top = (await e.go(m.before, NODES, 5)).filter(Boolean);
    if (winPct(top[0].cp) - chance > 10) continue;
    const rest = top.filter((t) => t.pv[0] !== m.lan);
    if (!rest.length) continue;
    // Moves about as good don't cost a try.
    const also = rest.filter((t) => winPct(t.cp) >= chance - 5 && !/[nbr]$/.test(t.pv[0].slice(4)));
    // What if they take it?
    const bait = takers(new Chess(m.after))[0]?.move;
    const after = bait && (await e.go(bait.after, NODES))[0];
    const taken = after ? winPct(after.cp) : 100;
    const points = offers(new Chess(m.before), m);
    const next = winPct(rest[0].cp);
    out.push({
      id,
      fen: m.before,
      prev: { fen: moves[i - 1].before, move: moves[i - 1].lan, san: moves[i - 1].san },
      also: also.map((t) => t.pv[0]),
      line: [m.san],
      mateIn: reply.mate < 0 ? 1 - reply.mate : null,
      game: moves.slice(i, i + 9).map((x) => x.san),
      chance: [Math.round(chance), Math.round(next)],
      result: me.result === 'win' ? 'won' : DRAWS.includes(me.result) ? 'drew' : 'lost',
      movesLeft: Math.ceil((moves.length - i - 1) / 2),
      ratings: [me.rating, opp.rating],
      speed: g.time_class,
      date: new Date(g.end_time * 1000).toISOString().slice(0, 10),
      url: g.url,
      // For picking puzzles and writing the idea; not published.
      notes: {
        // Close to the best move, taking it backfires, and either there was more to it than grabbing
        // material I'd win anyway or it ends in a quick checkmate.
        good: winPct(top[0].cp) - chance <= 5 && chance >= 50 && taken >= 55
          && (points >= 2 || chance - next >= 5) && (next < 97 || (after?.mate > 0 && after.mate <= 4)),
        points,
        best: sans(m.before, top[0].pv.slice(0, 5)).join(' '),
        reply: sans(m.after, reply.pv.slice(0, 8)).join(' '),
        ifTaken: bait && [bait.san, ...(after ? sans(bait.after, after.pv.slice(0, 7)) : [])].join(' '),
      },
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

/** When a line stops within three moves of a forced checkmate, play it out to the end. */
async function finish(e, p) {
  const c = new Chess(p.fen);
  for (const san of p.line) c.move(san);
  if (c.isGameOver()) return p;
  const top = (await e.go(c.fen(), NODES))[0];
  if (!(top.mate < 0 && top.mate >= -3)) return p;
  const line = [...p.line, ...sans(c.fen(), top.pv)];
  return line.at(-1).endsWith('#') ? { ...p, line } : p;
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
const all = games.flatMap((g) => cache[g.url] ?? []);
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '[]'));
const seen = new Set(old.map((p) => p.id));
const added = [];
for (const { notes, ...p } of all.filter((p) => !seen.has(p.id))) {
  if (ideas[p.id] === null) continue; // looked at, not good enough
  if (ideas[p.id]) added.push(withIdea(p, ideas[p.id]));
  else if (notes.good) console.log(`\nneeds an idea: ${JSON.stringify({ ...p, prev: p.prev.san, notes }, null, 1)}`);
}
// The reversed id mixes the years, as in build.mjs.
const flip = (p) => [...p.id].reverse().join('');
added.sort((a, b) => flip(a).localeCompare(flip(b)));
const list = await pool([...old.map((p) => (ideas[p.id] ? withIdea(p, ideas[p.id]) : p)), ...added], 'finish', finish);
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, '[\n' + list.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`${old.length} kept, ${added.length} added -> ${path.relative(process.cwd(), OUT)}`);
