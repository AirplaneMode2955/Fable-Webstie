/* Find puzzle-worthy blunders in my Chess.com games and write src/lib/blunder/puzzles.json.
   See README.md. Usage: node scripts/blunders/build.mjs */
import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '.cache/games');
const SCAN_CACHE = path.join(HERE, '.cache/scan.json');
const OUT = path.join(HERE, '../../src/lib/blunder/puzzles.json');
const ENGINE = path.join(HERE, 'node_modules/stockfish/bin/stockfish-19-lite-single.js');

const SCAN_NODES = 20_000; // quick look at every position
const DEEP_NODES = 1_500_000; // careful look at the candidates

/** Winning chances 0..100 for the side to move (Lichess's published curve). */
const winPct = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
const toCp = (kind, v) => (kind === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v);

class Engine {
  constructor() {
    this.p = spawn(process.execPath, [ENGINE], { stdio: ['pipe', 'pipe', 'ignore'] });
    this.rl = createInterface({ input: this.p.stdout });
    this.p.stdin.on('error', () => {}); // a write after a crash; the exit handler deals with it
    this.p.on('exit', (code, sig) => { this.dead = `engine stopped (${sig ?? code})`; this.fail?.(new Error(this.dead)); });
    this.p.stdin.write('uci\nsetoption name Hash value 32\n');
  }
  /** Top `multi` lines: [{cp, mate, pv}] from the side to move's point of view. */
  go(fen, nodes, multi = 1) {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(new Error(this.dead));
      this.fail = reject;
      const lines = [];
      const on = (l) => {
        const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)$/);
        if (m && !/ (lower|upper)bound /.test(l)) {
          lines[m[1] - 1] = { cp: toCp(m[2], +m[3]), mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ') };
        }
        if (l.startsWith('bestmove')) { this.rl.off('line', on); resolve(lines); }
      };
      this.rl.on('line', on);
      this.p.stdin.write(`setoption name MultiPV value ${multi}\nposition fen ${fen}\ngo nodes ${nodes}\n`);
    });
  }
  quit() { this.p.stdin.write('quit\n'); this.p.kill(); }
}

/** Share the items between engines. If an engine dies, retry its item once on a new one, then skip it (null). */
async function pool(items, label, work, save) {
  const out = new Array(items.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    let e = new Engine();
    while (next < items.length) {
      const i = next++;
      for (let tries = 1; out[i] === undefined; tries++) {
        try { out[i] = await work(e, items[i]); } catch (err) {
          if (!e.dead) throw err;
          console.log(`${label} ${i}: ${e.dead}${tries > 1 ? ', skipped' : ', trying again'}`);
          if (tries > 1) out[i] = null;
          e = new Engine();
        }
      }
      if (++done % 25 === 0) { console.log(`${label} ${done}/${items.length}`); await save?.(out); }
    }
    e.quit();
  }));
  return out;
}

function sanLine(fen, pv, max) {
  const g = new Chess(fen);
  const out = [];
  for (const u of pv.slice(0, max)) {
    out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
    if (g.isGameOver()) break;
  }
  return out;
}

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
const checked = await pool(cands, 'check', async (e, h) => {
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
    id: `${h.g.url.split('/').pop()}-${h.ply}`,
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
});

// One puzzle per game (the worst miss), so one bad night doesn't fill a week.
const byGame = new Map();
for (const p of checked.filter(Boolean)) {
  const cur = byGame.get(p.url);
  if (!cur || p.chance[0] - p.chance[1] > cur.chance[0] - cur.chance[1]) byGame.set(p.url, p);
}
// Keep already-published puzzles in place and append new ones, so past days never change.
const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '[]'));
const seen = new Set(old.map((p) => p.url));
const added = [...byGame.values()].filter((p) => !seen.has(p.url));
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
