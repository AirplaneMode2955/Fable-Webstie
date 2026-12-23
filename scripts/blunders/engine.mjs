/* Stockfish helpers shared by build.mjs: the engine wrapper, the worker pool, and the
   solver that works out how many moves of a puzzle have a clear answer. */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const ENGINE = path.join(import.meta.dirname, 'node_modules/stockfish/bin/stockfish-19-lite-single.js');

/** Winning chances 0..100 for the side to move (Lichess's published curve). */
export const winPct = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
const toCp = (kind, v) => (kind === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v);

export class Engine {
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
export async function pool(items, label, work, save) {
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

/* ── how long does a puzzle stay a puzzle? ── */
export const MAX_MOVES = 4; // the most moves a visitor has to find
const NODES = 600_000;
/** A position without its move counters. */
const spot = (fen) => fen.split(' ').slice(0, 4).join(' ');
const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });

/** Is the top move clearly the one to play? Any mate in one counts, since the game accepts every checkmate. */
export function clear([a, b], legal) {
  if (!a || legal < 2 || /[nbr]$/.test(a.pv[0].slice(4))) return false; // forced, or an underpromotion the board can't play
  if (a.mate === 1 || !b) return true;
  if (b.mate > 0) return false;
  if (a.mate > 0) return true;
  // Either it swings the game, or it wins a real chunk of material that everything else misses.
  return winPct(a.cp) - winPct(b.cp) >= 12 || (a.cp - b.cp >= 150 && b.cp <= 500);
}

/**
 * The solution from `fen`, starting with the right move `first`: my move, their reply, my move...
 * Goes on only while I have one clear move. When the opponent has several replies about as good as
 * each other, they pick the one that keeps the puzzle going longest. Never comes back to a position
 * it has been in, so a puzzle can't be the same two checks over and over. Returns moves like "e2e4".
 */
export async function solve(e, fen, first, depth = 1, seen = []) {
  seen = [...seen, spot(fen)];
  const c = new Chess(fen);
  c.move(uci(first));
  if (c.isGameOver() || depth >= MAX_MOVES) return [first];
  const replies = (await e.go(c.fen(), NODES, 4)).filter(Boolean);
  let line = [first];
  for (const r of replies) {
    if (winPct(replies[0].cp) - winPct(r.cp) > 5) break;
    const reply = r.pv[0];
    const d = new Chess(c.fen());
    d.move(uci(reply));
    if (d.isGameOver() || seen.includes(spot(d.fen()))) continue;
    const top = (await e.go(d.fen(), NODES, 2)).filter(Boolean);
    if (!clear(top, d.moves().length)) continue;
    const rest = await solve(e, d.fen(), top[0].pv[0], depth + 1, seen);
    if (rest.length + 2 > line.length) line = [first, reply, ...rest];
    if (line.length === 2 * (MAX_MOVES - depth) + 1) break;
  }
  return line;
}
