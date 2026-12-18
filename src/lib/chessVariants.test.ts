import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Both 5×5 variants keep their engine inline in the hosted game page. Pull it out and run it
// here, so a rules change can't ship without the move generator still being right.
function loadEngine(slug: string, name: string) {
  const html = readFileSync(join(process.cwd(), `public/arcade/${slug}/index.html`), 'utf8');
  const src = html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1];
  const scope: Record<string, any> = {};
  new Function('self', src)(scope);
  return scope[name];
}

const sq = (n: string) => 'abcde'.indexOf(n[0]) + (Number(n[1]) - 1) * 5;
const perft = (p: any, d: number): number => {
  if (!d) return 1;
  let n = 0;
  for (const m of p.legal()) { p.make(m); n += perft(p, d - 1); p.unmake(); }
  return n;
};
// Move counts from the start position, matching the shipped Mini Chess engine (no hazards, no upgrades)
const GARDNER = [7, 53, 506, 4775];

describe('Fairway Chess (5×5 with drafted hazards)', () => {
  const F = loadEngine('fairway-chess', 'Fairway');
  const W = F.WATER, S = F.SAND;
  function at(hazards: Record<string, number>, pieces: Record<string, number>) {
    const H = new Array(25).fill(0);
    for (const [k, v] of Object.entries(hazards)) H[sq(k)] = v;
    const p = new F.Position(H);
    p.b.fill(0);
    for (const [k, v] of Object.entries(pieces)) p.b[sq(k)] = v;
    return p;
  }
  const targets = (p: any, from: string) =>
    p.legal().filter((m: number) => (m & 31) === sq(from)).map((m: number) => F.sqName((m >> 5) & 31)).sort();

  it('plays plain Gardner chess when there are no hazards', () => {
    expect(GARDNER.map((_, i) => perft(new F.Position(), i + 1))).toEqual(GARDNER);
  });

  it('sliders fly over water but stop in sand', () => {
    expect(targets(at({ a3: W, a4: S }, { a1: 4, e1: 6, e5: -6 }), 'a1')).toEqual(['a2', 'a4', 'b1', 'c1', 'd1']);
  });

  it('a queen in sand only moves one square', () => {
    expect(targets(at({ c3: S }, { c3: 5, a1: 6, e5: -6 }), 'c3')).toEqual(['b2', 'b3', 'b4', 'c2', 'c4', 'd2', 'd3', 'd4']);
  });

  it('checks pass over water but not through sand; pawns cannot step into water', () => {
    expect(at({ c3: W }, { c1: 4, c5: -6, a1: 6 }).inCheck(-1)).toBe(true);
    expect(at({ c3: S }, { c1: 4, c5: -6, a1: 6 }).inCheck(-1)).toBe(false);
    expect(targets(at({ c3: W }, { c2: 1, a1: 6, e5: -6 }), 'c2')).toEqual([]);
  });

  it('draft rules: water only on empty squares, sand anywhere but a king', () => {
    const H = new Array(25).fill(0);
    expect(F.canPlace(H, W, sq('c3'))).toBe(true);
    expect(F.canPlace(H, W, sq('d1'))).toBe(false);
    expect(F.canPlace(H, S, sq('d5'))).toBe(true);
    expect(F.canPlace(H, S, sq('e1'))).toBe(false);
  });

  it('the bot drafts a legal course and then makes a legal move', () => {
    const H = new Array(25).fill(0);
    F.DRAFT.forEach((kind: number, i: number) => {
      const s = F.draftPick(H, kind, i % 2 === 0 ? -1 : 1, '1000');
      expect(F.canPlace(H, kind, s)).toBe(true);
      H[s] = kind;
    });
    const p = new F.Position(H);
    expect(p.legal()).toContain(F.chooseMove(p, '1000').move);
  });
});

describe('Gauntlet (5×5 with upgrades)', () => {
  const G = loadEngine('gauntlet', 'Gauntlet');
  const U = G.UP;
  function at(up: [number, number], pieces: Record<string, number>) {
    const p = new G.Position(up);
    p.b.fill(0);
    for (const [k, v] of Object.entries(pieces)) p.b[sq(k)] = v;
    return p;
  }
  const targets = (p: any, from: string) =>
    p.legal().filter((m: number) => (m & 31) === sq(from)).map((m: number) => G.sqName((m >> 5) & 31)).sort();

  it('plays plain Gardner chess with no upgrades', () => {
    expect(GARDNER.map((_, i) => perft(new G.Position(), i + 1))).toEqual(GARDNER);
  });

  it('piece upgrades add the promised moves', () => {
    expect(targets(at([U.KLEAP, 0], { a1: 6, e5: -6 }), 'a1')).toEqual(['a2', 'b1', 'b2', 'b3', 'c2']);
    expect(targets(at([U.DRAGON, 0], { c3: 4, a1: 6, e5: -6 }), 'c3')).toContain('b2');
    expect(targets(at([U.SIDESTEP | U.SPEAR | U.BACKSTEP, 0], { c3: 1, c4: -2, a1: 6, e5: -6 }), 'c3')).toEqual(['b3', 'c2', 'c4', 'd3']);
  });

  it('upgraded pieces give check with their new moves', () => {
    expect(at([0, U.ARCH], { a1: 6, b3: -3, e5: -6 }).inCheck(1)).toBe(true);
    expect(at([0, 0], { a1: 6, b3: -3, e5: -6 }).inCheck(1)).toBe(false);
  });

  it('setup upgrades change the starting army', () => {
    const b = Array.from(new G.Position([U.CAVALRY | U.CROWN, 0]).b);
    expect(b.slice(0, 10)).toEqual([5, 2, 3, 5, 6, 1, 2, 1, 2, 1]);
  });

  it('the bot returns a legal move in the early rounds', () => {
    for (const round of [1, 2, 3, 4]) {
      const p = new G.Position([U.ARCH, U.AMAZON | U.SPEAR]);
      expect(p.legal()).toContain(G.chooseMove(p, G.botFor(round)).move);
    }
  });
});
