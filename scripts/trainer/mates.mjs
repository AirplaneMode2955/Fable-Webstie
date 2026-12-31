/* Mating-pattern puzzles for /chess/train. See README.md.
   Usage: node scripts/trainer/mates.mjs mine      mates in one I missed -> src/lib/trainer/mates-mine.json
          node scripts/trainer/mates.mjs lichess   Lichess mates, sorted by pattern -> mates-lichess.json */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PATTERNS, patternOf } from '../../src/lib/trainer/patterns.ts';
import { Chess } from './engine.mjs';
import { eachRow } from './lichess-db.mjs';

const ME = 'eldricklover';
const HERE = import.meta.dirname;
const GAMES = path.join(HERE, '../blunders/.cache/games');
const OUT = path.join(HERE, '../../src/lib/trainer');
const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const write = (name, all) => writeFile(path.join(OUT, name), all.length ? '[\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n' : '[]\n');
const tally = (keys) => PATTERNS.map((p) => `${p}:${keys.filter((k) => k === p).length}`).join(' ');

/** The only checkmate in a position, or null when there are none or several. */
function onlyMate(fen) {
  const c = new Chess(fen);
  const hits = c.moves({ verbose: true }).filter((m) => m.san.endsWith('#'));
  return hits.length === 1 && !(hits[0].promotion && hits[0].promotion !== 'q') ? hits[0] : null;
}

async function mine() {
  const out = [];
  let games = 0;
  for (const f of (await readdir(GAMES)).filter((x) => /^\d{4}-\d\d\.json$/.test(x)).sort()) {
    for (const g of JSON.parse(await readFile(path.join(GAMES, f), 'utf8')).games ?? []) {
      if (g.rules !== 'chess' || !g.pgn) continue;
      const c = new Chess();
      try { c.loadPgn(g.pgn); } catch { continue; }
      games++;
      const me = g.white.username.toLowerCase() === ME ? 'w' : 'b';
      const moves = c.history({ verbose: true });
      moves.forEach((m, ply) => {
        if (m.color !== me || !ply || m.san.endsWith('#')) return;
        const hit = onlyMate(m.before);
        const pattern = hit && patternOf(hit.after);
        if (!pattern) return;
        const prev = moves[ply - 1];
        out.push({
          id: `${g.url.split('/').pop()}-${ply}`,
          fen: m.before,
          prev: { fen: prev.before, move: prev.lan, san: prev.san },
          line: [hit.san], also: [], played: m.lan, playedSan: m.san, punish: [], clear: false, chance: [100, 100],
          themes: [pattern],
          opp: (me === 'w' ? g.black : g.white).rating, speed: g.time_class,
          date: new Date(g.end_time * 1000).toISOString().slice(0, 10), url: g.url,
        });
      });
    }
  }
  out.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  // One per game and pattern: a mate missed three moves running is one lesson.
  const seen = new Set();
  const kept = out.filter((p) => { const k = p.id.split('-')[0] + p.themes[0]; return !seen.has(k) && seen.add(k); });
  await write('mates-mine.json', kept);
  console.log(`${games} games, ${out.length} missed mates in one, ${kept.length} kept\n${tally(kept.map((p) => p.themes[0]))}`);
}

/** Rare patterns need a bigger slice of the file than common ones. */
const MB = 120;
const LOW = 600, HIGH = 1900, PER_BUCKET = 8; // per pattern, for every 100 points

async function lichess() {
  const kept = Object.fromEntries(PATTERNS.map((p) => [p, {}]));
  await eachRow(MB, (l) => {
    const [id, fen, moves, rating, rd, pop, plays, themes] = l.split(',');
    const r = +rating;
    if (!(r >= LOW && r < HIGH) || +rd > 95 || +pop < 85 || +plays < 300 || !/\bmateIn[123]\b/.test(themes)) return;
    const m = moves.split(' ');
    if (m.some((x) => /[nbr]$/.test(x.slice(4)))) return;
    const bucket = Math.floor(r / 100);
    if (PATTERNS.every((p) => (kept[p][bucket]?.length ?? 0) >= PER_BUCKET)) return;
    const c = new Chess(fen);
    m.slice(0, -1).forEach((x) => c.move(uci(x)));
    const last = c.fen();
    c.move(uci(m.at(-1)));
    const p = patternOf(c.fen());
    if (!p) return;
    const b = (kept[p][bucket] ??= []);
    // Looking for a second checkmate is the slow part, so it goes last.
    if (b.length < PER_BUCKET && onlyMate(last)) b.push([id, fen, moves, r, themes, p]);
  });
  const all = Object.values(kept).flatMap((x) => Object.values(x).flat());
  await write('mates-lichess.json', all);
  console.log(`${all.length} kept\n${tally(all.map((r) => r[5]))}`);
}

const run = { mine, lichess }[process.argv[2]];
if (!run) throw new Error('Say which: mine or lichess');
await run();
