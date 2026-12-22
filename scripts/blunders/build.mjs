/* Find puzzle-worthy blunders in my Chess.com games and write src/lib/blunder/puzzles.json.
   See README.md. Usage: node scripts/blunders/build.mjs [other-output.json] */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Chess } from 'chess.js';
import { pool, sanLine, winPct } from './engine.mjs';
import { extend } from './extend.mjs';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '.cache/games');
const SCAN_CACHE = path.join(HERE, '.cache/scan.json');
const CHECK_CACHE = path.join(HERE, '.cache/check.json');
const OUT = path.resolve(process.argv[2] ?? path.join(HERE, '../../src/lib/blunder/puzzles.json'));

const SCAN_NODES = 20_000; // quick look at every position
const DEEP_NODES = 1_500_000; // careful look at the candidates

/* ── load ── */
const games = [];
for (const f of (await readdir(GAMES)).filter((f) => /^\d{4}-\d\d\.json$/.test(f)).sort()) {
  for (const g of JSON.parse(await readFile(path.join(GAMES, f), 'utf8')).games ?? []) {
    if (g.rules === 'chess' && g.pgn) games.push(g);
  }
}
console.log(`${games.length} games`);

/* ── pass 1: quick scan (cached per game, so weekly runs only look at new ones) ── */
await mkdir(path.dirname(SCAN_CACHE), { recursive: true });
const cache = JSON.parse(await readFile(SCAN_CACHE, 'utf8').catch(() => '{}'));
const fresh = games.filter((g) => !cache[g.url]);
async function keep(done) {
  fresh.forEach((g, i) => { if (done[i]) cache[g.url] = done[i]; });
  await writeFile(SCAN_CACHE, JSON.stringify(cache));
}
const scanned = await pool(fresh, 'scan', async (e, g) => {
  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return []; }
  const moves = c.history({ verbose: true });
  const mine = g.white.username.toLowerCase() === ME ? 'w' : 'b';
  const evals = [];
  for (const m of moves) evals.push((await e.go(m.before, SCAN_NODES))[0]?.cp ?? 0);
  const hits = [];
  moves.forEach((m, i) => {
    if (m.color !== mine || i < 8 || i + 1 >= moves.length) return;
    const before = winPct(evals[i]), after = 100 - winPct(evals[i + 1]);
    if (before >= 45 && before - after >= 20) {
      hits.push({ fen: m.before, played: m.lan, san: m.san, ply: i, left: moves.length - i - 1 });
    }
  });
  return hits;
}, keep);
await keep(scanned);

/* ── pass 2: careful check. Keep only positions with one clearly right idea. ── */
const cands = games.flatMap((g) => (cache[g.url] ?? []).map((h) => ({ ...h, g })));
console.log(`${cands.length} candidates`);
const idOf = (h) => `${h.g.url.split('/').pop()}-${h.ply}`;
const checkCache = JSON.parse(await readFile(CHECK_CACHE, 'utf8').catch(() => '{}'));
const unchecked = cands.filter((h) => !(idOf(h) in checkCache));
async function keepChecks(done) {
  unchecked.forEach((h, i) => { if (done[i] !== undefined) checkCache[idOf(h)] = done[i]; });
  await writeFile(CHECK_CACHE, JSON.stringify(checkCache));
}
await keepChecks(await pool(unchecked, 'check', async (e, h) => {
  const c = new Chess(h.fen);
  if (c.moves().length < 6) return null;
  const top = (await e.go(h.fen, DEEP_NODES, 4)).filter(Boolean);
  if (top.length < 2) return null;
  const best = winPct(top[0].cp);
  c.move({ from: h.played.slice(0, 2), to: h.played.slice(2, 4), promotion: h.played[4] });
  if (c.isGameOver()) return null;
  const reply = (await e.go(c.fen(), DEEP_NODES))[0];
  const after = 100 - winPct(reply.cp);
  // Every mate counts as equally right; otherwise within 5 points of the best move.
  const ok = top.filter((t) => (top[0].mate > 0 && t.mate > 0) || best - winPct(t.cp) <= 5);
  const next = top[ok.length];
  if (ok.length > 2 || !next) return null;
  if (best < 50 || best - after < 25 || best - winPct(next.cp) < 15) return null;
  // Skip my own move, and underpromotions (the board always promotes to a queen).
  if (ok.some((t) => t.pv[0] === h.played || /[nbr]$/.test(t.pv[0].slice(4)))) return null;
  const mine = h.fen.split(' ')[1];
  const me = mine === 'w' ? h.g.white : h.g.black;
  const opp = mine === 'w' ? h.g.black : h.g.white;
  const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
  return {
    id: idOf(h),
    fen: h.fen,
    best: ok.map((t) => t.pv[0]),
    bestSan: sanLine(h.fen, top[0].pv, 1)[0],
    line: sanLine(h.fen, top[0].pv, 5),
    mateIn: top[0].mate > 0 ? top[0].mate : null,
    played: h.played,
    playedSan: h.san,
    punish: sanLine(c.fen(), reply.pv, 3),
    chance: [Math.round(best), Math.round(after)],
    result: me.result === 'win' ? 'won' : DRAWS.includes(me.result) ? 'drew' : 'lost',
    movesLeft: Math.ceil(h.left / 2),
    ratings: [me.rating, opp.rating],
    speed: h.g.time_class,
    date: new Date(h.g.end_time * 1000).toISOString().slice(0, 10),
    url: h.g.url,
  };
}, keepChecks));

// Keep already-published puzzles in place and append new ones, so past days never change.
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '[]'));
const seen = new Set(old.map((p) => p.url));
const passed = cands.map((h) => checkCache[idOf(h)]).filter((p) => p && !seen.has(p.url));
await extend(passed);

// Only positions with at least two moves to find, and one per game: the longest line, then the worst miss.
const byGame = new Map();
const rank = (p) => p.more.length * 1000 + p.chance[0] - p.chance[1];
for (const p of passed.filter((p) => p.more.length)) {
  const cur = byGame.get(p.url);
  if (!cur || rank(p) > rank(cur)) byGame.set(p.url, p);
}
const added = [...byGame.values()];
// Sorting on the reversed id mixes the years, so a week of puzzles isn't all from one month.
added.sort((a, b) => a.id.split('').reverse().join('').localeCompare(b.id.split('').reverse().join('')));
// The opponent's move that led here, so the board can play it before handing over the turn.
const pgns = new Map(games.map((g) => [g.url, g.pgn]));
for (const p of [...old, ...added]) {
  if (p.prev) continue;
  const c = new Chess();
  c.loadPgn(pgns.get(p.url));
  const m = c.history({ verbose: true })[Number(p.id.split('-')[1]) - 1];
  p.prev = { fen: m.before, move: m.lan, san: m.san };
}
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, '[\n' + [...old, ...added].map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`${old.length} kept, ${added.length} added -> ${path.relative(process.cwd(), OUT)}`);
