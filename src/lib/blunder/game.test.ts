import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  LAUNCH, MAX_TRIES, applyVerdict, captures, dailyIndex, found, isOut, judge, misses, moreTries, movePieces, movesToFind,
  newAttempt, numbered, parseAttempt, pathOf, shareText, sideToMove, steps, triesLeft, tryMove,
  type BlunderPuzzle,
} from './game';
import data from './puzzles.json';

const puzzles = data as unknown as BlunderPuzzle[];
const BACK_RANK = '6k1/1p3ppp/pq6/3n4/3P4/P4N2/1r3PPP/2Q1R1K1 w - - 0 24';
const sample = { also: ['c1c8'], played: 'f3g5' } as BlunderPuzzle;
const answer = steps(BACK_RANK, ['Re8#'])[0];

describe('daily pick', () => {
  it('starts at 0, walks forward, wraps, and copes with earlier dates', () => {
    expect(dailyIndex(LAUNCH, 5)).toBe(0);
    expect(dailyIndex('2026-12-23', 5)).toBe(1);
    expect(dailyIndex('2026-12-27', 5)).toBe(0);
    expect(dailyIndex('2026-12-21', 5)).toBe(4);
  });
  it('moves one a day across daylight saving changes', () => {
    expect(dailyIndex('2027-03-15', 1000) - dailyIndex('2027-03-14', 1000)).toBe(1);
  });
});

describe('moves', () => {
  it('rejects illegal moves and spots checkmate', () => {
    expect(tryMove(BACK_RANK, 'e1', 'd3')).toBeNull();
    expect(tryMove(BACK_RANK, 'e1', 'e8')?.mate).toBe(true);
  });
  it('judges right, also, mine and wrong', () => {
    expect(judge(sample, 0, answer, 'e1', 'e8')).toBe('right');
    expect(judge(sample, 0, answer, 'c1', 'c8')).toBe('also');
    expect(judge(sample, 0, answer, 'f3', 'g5')).toBe('mine');
    expect(judge(sample, 0, answer, 'h2', 'h3')).toBe('wrong');
    expect(judge(sample, 0, answer, 'h2', 'h3', true)).toBe('right');
    // After the first move, only the solution or a checkmate will do.
    expect(judge(sample, 1, answer, 'c1', 'c8')).toBe('wrong');
  });
  it('numbers lines from either side', () => {
    expect(numbered(BACK_RANK, ['Ng5', 'Rb1', 'Qxb1'])).toEqual(['24. Ng5', 'Rb1', '25. Qxb1']);
    expect(numbered(BACK_RANK.replace(' w ', ' b '), ['Rb1', 'Qxb1'])).toEqual(['24... Rb1', '25. Qxb1']);
  });
  it('bends knight moves into an L, long side first', () => {
    expect(pathOf('g1', 'f3')).toEqual(['g1', 'g3', 'f3']);
    expect(pathOf('g1', 'f3', true)).toEqual(['g1', 'f1', 'f3']);
    expect(pathOf('b8', 'd7')).toEqual(['b8', 'd8', 'd7']);
    expect(pathOf('a1', 'c3')).toEqual(['a1', 'c3']);
    expect(pathOf('a1', 'a8')).toEqual(['a1', 'a8']);
  });
});

describe('pieces on the board', () => {
  const at = (ps: ReturnType<typeof movePieces>, sq: string) => ps.find((p) => p.sq === sq && !p.gone);
  const walk = (fen: string, sans: string[]) =>
    [fen, ...steps(fen, sans).map((s) => s.fen)].reduce((all, f, i) => [...all, movePieces(all[i - 1] ?? [], f, i)], [] as ReturnType<typeof movePieces>[]);

  it('moves both pieces when castling', () => {
    const [a, b] = walk('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', ['O-O']);
    expect(at(b, 'g1')?.id).toBe(at(a, 'e1')?.id);
    expect(at(b, 'f1')?.id).toBe(at(a, 'h1')?.id);
    expect(at(b, 'a1')?.id).toBe(at(a, 'a1')?.id);
  });
  it('fades a captured piece for one move only', () => {
    const [a, b, c] = walk('4k3/8/8/3p4/8/8/3R4/4K3 w - - 0 1', ['Rxd5', 'Ke7']);
    expect(at(b, 'd5')?.id).toBe(at(a, 'd2')?.id);
    expect(b.filter((p) => p.gone).map((p) => p.type)).toEqual(['p']);
    expect(c.some((p) => p.gone)).toBe(false);
  });
  it('turns a promoting pawn into the queen', () => {
    const [a, b] = walk('8/P3k3/8/8/8/8/8/4K3 w - - 0 1', ['a8=Q']);
    expect(at(b, 'a8')).toMatchObject({ id: at(a, 'a7')?.id, type: 'q' });
    expect(b.some((p) => p.gone)).toBe(false);
  });
  it('counts captures and material', () => {
    expect(captures('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'w')).toEqual({ taken: [], ahead: 0 });
    expect(captures('rnb1kbnr/ppppppp1/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'w')).toEqual({ taken: ['q', 'p'], ahead: 10 });
  });
});

describe('attempts', () => {
  const miss = (a = newAttempt('x'), n = MAX_TRIES) => {
    for (let i = 0; i < n; i++) a = applyVerdict(a, 'wrong', false);
    return a;
  };
  it('walks through the moves, and only the last one solves it', () => {
    const one = applyVerdict(miss(newAttempt('x'), 1), 'right', false);
    expect([found(one), misses(one), one.done]).toEqual([1, 1, null]);
    expect(applyVerdict(one, 'also', false)).toBe(one);
    const two = applyVerdict(one, 'right', true);
    expect([found(two), two.done]).toEqual([2, 'solved']);
    expect(applyVerdict(two, 'wrong', false)).toBe(two);
  });
  it('shares three tries across the moves, and more tries keep it going', () => {
    const out = miss(applyVerdict(miss(newAttempt('x'), 2), 'right', false), 1);
    expect(isOut(out)).toBe(true);
    expect(out.done).toBeNull();
    expect(applyVerdict(out, 'right', true)).toBe(out);
    const more = moreTries(out);
    expect(triesLeft(more)).toBe(MAX_TRIES);
    expect(found(more)).toBe(1);
    expect(moreTries(more)).toBe(more);
  });
  it('restores a half-finished puzzle', () => {
    const a = { ...applyVerdict(miss(newAttempt('x'), 1), 'right', false), hint: 1 };
    expect(parseAttempt(JSON.stringify(a), 'x', 3)).toEqual(a);
    // A save that has more moves than the puzzle can't be trusted.
    expect(parseAttempt(JSON.stringify(a), 'x', 1)).toEqual(newAttempt('x'));
    expect(parseAttempt(JSON.stringify(a), 'y', 3)).toEqual(newAttempt('y'));
    expect(parseAttempt('nope', 'z', 3)).toEqual(newAttempt('z'));
  });
  it('restores saves from the one-move version', () => {
    const old = (more: string) => parseAttempt(`{"id":"x","wrong":["a2a3"],"extra":0,${more}}`, 'x', 3);
    expect(old('"hint":false,"done":null')).toEqual({ id: 'x', marks: 'x', extra: 0, hint: null, done: null });
    expect(old('"hint":true,"done":"solved"')).toEqual({ id: 'x', marks: 'xo', extra: 0, hint: 0, done: 'solved' });
  });
  it('shares the shape of the attempt, not the moves', () => {
    const a = applyVerdict(applyVerdict(miss(newAttempt('x'), 1), 'right', false), 'right', true);
    const t = shareText('2026-12-22', a);
    expect(t).toContain('solved in 2 moves, 1 miss');
    expect(t).toContain('🟥🟩🟩');
  });
});

describe('puzzle file', () => {
  it('has puzzles with unique ids', () => {
    expect(puzzles.length).toBeGreaterThan(0);
    expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
  });
  it.each(puzzles.map((p) => [p.id, p] as const))('%s is playable', (_id, p) => {
    const total = movesToFind(p);
    expect([2, 3, 4]).toContain(total);
    const line = steps(p.fen, p.line);
    expect(line.map((s) => s.san)).toEqual(p.line);
    const spots = [p.fen, ...line.map((s) => s.fen)].map((f) => f.split(' ').slice(0, 4).join(' '));
    expect(new Set(spots).size).toBe(spots.length);
    // The board can only promote to a queen, so every move to find has to be playable on it.
    line.forEach((s, i) => {
      if (i % 2 === 0) expect(tryMove(i ? line[i - 1].fen : p.fen, s.from, s.to)?.fen).toBe(s.fen);
    });
    const first = line[0].from + line[0].to;
    for (const m of p.also) expect(tryMove(p.fen, m.slice(0, 2), m.slice(2, 4))).not.toBeNull();
    for (const m of [first, ...p.also]) expect(m).not.toBe(p.played);
    expect(new Chess(p.fen).moves()).toContain(p.playedSan);
    expect(sideToMove(p.prev.fen)).not.toBe(sideToMove(p.fen));
    const lead = steps(p.prev.fen, [p.prev.san])[0];
    expect(lead.fen).toBe(p.fen);
    expect(p.prev.move.slice(0, 4)).toBe(lead.from + lead.to);
    expect(steps(p.fen, [p.playedSan, ...p.punish])).toHaveLength(p.punish.length + 1);
    expect(p.chance[0]).toBeGreaterThan(p.chance[1]);
  });
});
