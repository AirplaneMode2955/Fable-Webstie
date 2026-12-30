/* My own mistakes, turned into puzzles for /chess/train -> src/lib/trainer/mine.json. See README.md.
   Usage: node scripts/trainer/games.mjs (after scripts/blunders/fetch.mjs) */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Chess, pool, solve, winPct } from './engine.mjs';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '../blunders/.cache/games');
const CACHE = path.join(HERE, '.cache/scan.json');
const OUT = path.join(HERE, '../../src/lib/trainer/mine.json');
const SINCE = Date.UTC(2024, 0) / 1000; // older mistakes say little about how I play now
const SCAN_NODES = 20_000;
const DEEP_NODES = 600_000;
const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });

function sans(fen, pv) {
  const c = new Chess(fen);
  return pv.map((u) => c.move(uci(u)).san);
}

const games = [];
for (const f of (await readdir(GAMES)).filter((f) => /^\d{4}-\d\d\.json$/.test(f)).sort()) {
  for (const g of JSON.parse(await readFile(path.join(GAMES, f), 'utf8')).games ?? []) {
    if (g.rules === 'chess' && g.pgn && g.end_time >= SINCE) games.push(g);
  }
}
console.log(`${games.length} games`);

/* Pass 1: a quick look at every position, cached per game. */
await mkdir(path.dirname(CACHE), { recursive: true });
const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
const fresh = games.filter((g) => !cache[g.url]);
const keep = async (done) => {
  fresh.forEach((g, i) => { if (done[i]) cache[g.url] = done[i]; });
  await writeFile(CACHE, JSON.stringify(cache));
};
await keep(await pool(fresh, 'scan', async (e, g) => {
  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return []; }
  const moves = c.history({ verbose: true });
  const mine = g.white.username.toLowerCase() === ME ? 'w' : 'b';
  const evals = [];
  for (const m of moves) evals.push(winPct((await e.go(m.before, SCAN_NODES))[0]?.cp ?? 0));
  return moves.flatMap((m, i) => {
    if (m.color !== mine || i < 6 || i + 1 >= moves.length) return [];
    const after = 100 - evals[i + 1];
    return evals[i] >= 40 && evals[i] - after >= 18
      ? [{ fen: m.before, played: m.lan, san: m.san, ply: i, prev: { fen: moves[i - 1].before, move: moves[i - 1].lan, san: moves[i - 1].san } }]
      : [];
  });
}, keep));

/* Pass 2: a careful look. Keep positions with a clear answer. */
const cands = games.flatMap((g) => (cache[g.url] ?? []).map((h) => ({ ...h, g })));
console.log(`${cands.length} candidates`);
const found = await pool(cands, 'check', async (e, h) => {
  const c = new Chess(h.fen);
  if (c.moves().length < 5) return null;
  const top = (await e.go(h.fen, DEEP_NODES, 4)).filter(Boolean);
  if (top.length < 2) return null;
  const best = winPct(top[0].cp);
  const taken = c.move(uci(h.played));
  if (c.isGameOver()) return null;
  const after = c.fen();
  const replies = (await e.go(after, DEEP_NODES, 3)).filter(Boolean);
  const now = 100 - winPct(replies[0].cp);
  const good = (list) => list.filter((t) => (list[0].mate > 0 && t.mate > 0) || winPct(list[0].cp) - winPct(t.cp) <= 5);
  const ok = good(top);
  const next = top[ok.length];
  if (ok.length > 3 || !next || best < 45 || best - now < 20 || best - winPct(next.cp) < 10) return null;
  if (ok.some((t) => t.pv[0] === h.played || /[nbr]$/.test(t.pv[0].slice(4)))) return null;
  const line = await solve(e, h.fen, ok[0].pv[0]);

  // Their reply is worth asking about when it stands out from the rest.
  const okR = good(replies);
  const clear = okR.length === 1 && replies[1] && winPct(replies[0].cp) - winPct(replies[1].cp) >= 12 && !/[nbr]$/.test(replies[0].pv[0].slice(4));
  const hit = new Chess(after).move(uci(replies[0].pv[0]));
  const first = new Chess(h.fen).move(uci(ok[0].pv[0]));
  const themes = [
    hit.captured && 'reply',
    taken.captured && 'trade',
    taken.piece === 'p' && !taken.captured && 'pawn',
    best >= 75 && 'ahead',
    (first.captured || /[+#]/.test(first.san)) && 'forcing',
    h.ply < 22 && 'opening',
  ].filter(Boolean);
  if (!themes.length) return null;
  const mine = h.fen.split(' ')[1] === 'w';
  return {
    id: `${h.g.url.split('/').pop()}-${h.ply}`,
    fen: h.fen,
    prev: h.prev,
    line: sans(h.fen, line),
    also: ok.slice(1).map((t) => t.pv[0]),
    played: h.played,
    playedSan: h.san,
    punish: sans(after, replies[0].pv.slice(0, 3)),
    clear,
    chance: [Math.round(best), Math.round(now)],
    themes,
    opp: (mine ? h.g.black : h.g.white).rating,
    speed: h.g.time_class,
    date: new Date(h.g.end_time * 1000).toISOString().slice(0, 10),
    url: h.g.url,
  };
});
const all = found.filter(Boolean).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, '[\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
const n = {};
for (const p of all) for (const t of p.themes) n[t] = (n[t] ?? 0) + 1;
console.log(`${all.length} puzzles`, n);
process.exit(0);
