/* Stockfish helpers shared by build.mjs and extend.mjs. */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const ENGINE = path.join(import.meta.dirname, 'node_modules/stockfish/bin/stockfish-19-lite-single.js');

/** Winning chances 0..100 for the side to move (Lichess's published curve). */
export const winPct = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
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

export function sanLine(fen, pv, max) {
  const g = new Chess(fen);
  const out = [];
  for (const u of pv.slice(0, max)) {
    out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
    if (g.isGameOver()) break;
  }
  return out;
}
