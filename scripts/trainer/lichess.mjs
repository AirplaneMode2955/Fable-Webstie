/* Pick puzzles from Lichess's free database (CC0) -> src/lib/trainer/lichess.json. See README.md.
   Usage: node scripts/trainer/lichess.mjs */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { eachRow } from './lichess-db.mjs';

const OUT = path.join(import.meta.dirname, '../../src/lib/trainer/lichess.json');
const MB = 40;
const LOW = 900, HIGH = 1900, PER_BUCKET = 14; // 14 puzzles per theme for every 100 points

/* Rarest first: a puzzle goes to the first lesson it fits. */
const OPENINGS = /Englund|Queens_Pawn|Queens_Gambit|Italian_Game|Ruy_Lopez|Colle|French_Defense|Four_Knights/;
const FITS = [
  ['opening', (t, o) => t.has('opening') && OPENINGS.test(o)],
  ['reply', (t) => t.has('defensiveMove')],
  ['trade', (t) => t.has('capturingDefender') || t.has('intermezzo') || t.has('hangingPiece')],
  ['ahead', (t) => t.has('mateIn2') || t.has('mateIn3')],
  ['pawn', (t) => t.has('exposedKing') || t.has('kingsideAttack')],
  ['forcing', (t) => ['fork', 'pin', 'skewer', 'discoveredAttack', 'deflection'].some((x) => t.has(x))],
];

const kept = Object.fromEntries(FITS.map(([k]) => [k, {}]));
let rows = 0;
function row(l) {
  const [id, fen, moves, rating, rd, pop, plays, themes, , open = ''] = l.split(',');
  const r = +rating, m = moves?.split(' ') ?? [];
  if (!(r >= LOW && r < HIGH) || +rd > 90 || +pop < 90 || +plays < 800 || m.length > 8 || m.some((x) => /[nbr]$/.test(x.slice(4)))) return;
  rows++;
  const t = new Set(themes.split(' '));
  const key = FITS.find(([, f]) => f(t, open))?.[0];
  if (!key) return;
  const b = (kept[key][Math.floor(r / 100)] ??= []);
  if (b.length < PER_BUCKET) b.push([id, fen, moves, r, themes, key]);
}
await eachRow(MB, row);
const all = Object.values(kept).flatMap((x) => Object.values(x).flat());
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, '[\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(`${rows} usable, ${all.length} kept`);
for (const [k, b] of Object.entries(kept)) console.log(k, Object.entries(b).map(([r, x]) => `${r}00:${x.length}`).join(' '));
