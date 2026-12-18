import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The Fairway Chess engine lives inline in the hosted game page. Pull it out and run it here,
// so a change to the rules can't ship without the move generator still being right.
const html = readFileSync(join(process.cwd(), 'public/arcade/fairway-chess/index.html'), 'utf8');
const src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1];
const scope: Record<string, any> = {};
new Function('self', src)(scope);
const F = scope.Fairway;

const sq = (n: string) => 'abcdefgh'.indexOf(n[0]) + (Number(n[1]) - 1) * 8;
function at(fen: string, hazards: Record<string, number> = {}) {
  const p = F.Position.fromFEN(fen);
  p.H = new Uint8Array(64);
  for (const [k, v] of Object.entries(hazards)) p.H[sq(k)] = v;
  return p;
}
const targets = (p: any, from: string) =>
  p.legal().filter((m: number) => F.mFrom(m) === sq(from)).map((m: number) => F.sqName(F.mTo(m))).sort();

describe('Fairway Chess engine: plain chess (no hazards)', () => {
  it('matches standard perft counts', () => {
    expect([1, 2, 3].map((d) => new F.Position(0).perft(d))).toEqual([20, 400, 8902]);
    const kiwipete = F.Position.fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    expect([1, 2].map((d) => kiwipete.perft(d))).toEqual([48, 2039]);
    const promo = F.Position.fromFEN('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
    expect([1, 2, 3].map((d) => promo.perft(d))).toEqual([6, 264, 9467]);
  });
});

describe('Fairway Chess engine: hazards', () => {
  const W = 1, S = 2;

  it('sliders fly over water but stop in sand', () => {
    expect(targets(at('7k/8/8/8/8/8/8/R6K w - - 0 1', { a4: W, a6: S }), 'a1')).toEqual(
      ['a2', 'a3', 'a5', 'a6', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1'],
    );
  });

  it('a slider that starts in sand only moves one square', () => {
    expect(targets(at('7k/8/8/8/3R4/8/8/7K w - - 0 1', { d4: S }), 'd4')).toEqual(['c4', 'd3', 'd5', 'e4']);
  });

  it('checks follow the same rules', () => {
    expect(at('3k4/8/8/8/8/8/3R4/7K b - - 0 1', { d5: W }).inCheck()).toBe(true);
    expect(at('3k4/8/8/8/8/8/3R4/7K b - - 0 1', { d5: S }).inCheck()).toBe(false);
    expect(at('8/8/8/3k4/8/8/3Q4/7K b - - 0 1', { d2: S }).inCheck()).toBe(false);
    expect(at('8/8/8/8/3k4/3Q4/8/7K b - - 0 1', { d3: S }).inCheck()).toBe(true);
  });

  it('pawns: no stepping into water, two-step jumps water but not sand', () => {
    const pawn = '7k/8/8/8/8/8/3P4/7K w - - 0 1';
    expect(targets(at(pawn, { d3: W }), 'd2')).toEqual(['d4']);
    expect(targets(at(pawn, { d3: S }), 'd2')).toEqual(['d3']);
    expect(targets(at(pawn, { d4: W }), 'd2')).toEqual(['d3']);
  });

  it('knights jump anything but cannot land in water', () => {
    expect(targets(at('7k/8/8/8/8/8/8/1N5K w - - 0 1', { c3: W }), 'b1')).toEqual(['a3', 'd2']);
  });

  it('every hole is mirrored, keeps hazards off the back ranks, and the hash stays consistent', () => {
    for (let h = 1; h <= 18; h++) {
      const H = F.holeLayout(h);
      for (let s = 0; s < 64; s++) {
        expect(H[s]).toBe(H[(7 - (s >> 3)) * 8 + (s & 7)]);
        if (s < 16 || s >= 48) expect(H[s]).toBe(0);
      }
      const p = new F.Position(h);
      for (let i = 0; i < 20; i++) {
        const legal = p.legal();
        if (!legal.length) break;
        p.make(legal[(i * 7) % legal.length]);
        const [lo, hi] = [p.hlo, p.hhi];
        p.rehash();
        expect([p.hlo, p.hhi]).toEqual([lo, hi]);
      }
    }
  });

  it('the bot returns a legal move at every level', () => {
    for (const level of ['400', '1000', '2000']) {
      const p = new F.Position(9);
      const { move } = F.chooseMove(p, level);
      expect(p.legal()).toContain(move);
    }
  });
});
