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

describe('Gauntlet (5×5, build your army)', () => {
  const G = loadEngine('gauntlet', 'Gauntlet');
  const { P, N, B, R, Q, K } = G;
  const board = (pieces: Record<string, number>) => {
    const b = new Array(25).fill(0);
    for (const [k, v] of Object.entries(pieces)) b[sq(k)] = v;
    return b;
  };

  it('plays standard chess rules (Gardner perft)', () => {
    const gardner = board({ a1: R, b1: N, c1: B, d1: Q, e1: K, a2: P, b2: P, c2: P, d2: P, e2: P,
      a4: -P, b4: -P, c4: -P, d4: -P, e4: -P, a5: -R, b5: -N, c5: -B, d5: -Q, e5: -K });
    expect(GARDNER.map((_, i) => perft(new G.Position(gardner), i + 1))).toEqual(GARDNER);
  });

  it('round 1 is king and pawn against king and two pawns', () => {
    expect(G.material(G.START, 1)).toBe(1);
    expect(G.material(G.START, -1)).toBe(2);
    expect(new G.Position().legal().length).toBeGreaterThan(0);
  });

  it('you place pieces on your back two rows, pawns on the second row only', () => {
    const rook = G.placeSquares(G.START, R, 1).map(G.sqName);
    expect(rook.every((n: string) => n[1] === '1' || n[1] === '2')).toBe(true);
    expect(rook).not.toContain('c1');
    expect(G.placeSquares(G.START, P, 1).map(G.sqName).every((n: string) => n[1] === '2')).toBe(true);
  });

  it('a placement can never start a king in check', () => {
    // a rook on c1 would see straight up to the bot king once the c-pawn is gone
    const b = board({ a1: K, c5: -K });
    expect(G.placeSquares(b, R, 1).map(G.sqName)).not.toContain('c1');
    expect(G.setupOk(board({ a1: K, c5: -K, c2: R }))).toBe(false);
  });

  it('the bot adds a piece each round and stays ahead in material', () => {
    let b: number[] = Array.from(G.START as number[]);
    for (let round = 2; round <= G.ROUNDS; round++) {
      const offer = G.offerPieces(b, round);
      expect(offer.length).toBeGreaterThan(0);
      const t = offer[0];
      b[G.placeSquares(b, t, 1)[0]] = t;
      const before = b.filter((x: number) => x < 0).length;
      const grown = G.botGrow(b, round);
      b = grown.board;
      expect(grown.added || grown.upgraded).toBeTruthy();
      if (grown.added) expect(b.filter((x: number) => x < 0).length).toBe(before + 1);
      expect(G.material(b, -1)).toBeGreaterThan(G.material(b, 1));
      expect(G.setupOk(b)).toBe(true);
    }
  });

  it('the bot returns a legal move in the early rounds', () => {
    for (const round of [1, 2, 3, 4]) {
      const p = new G.Position();
      expect(p.legal()).toContain(G.chooseMove(p, G.botFor(round)).move);
    }
  });
});
