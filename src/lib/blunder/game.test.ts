import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  LAUNCH, MAX_TRIES, applyVerdict, dailyIndex, isOut, judge, moreTries, moveCount, newAttempt, numbered, parseAttempt, shareText,
  sideToMove, steps, triesLeft, tryMove, turnAt,
  type BlunderPuzzle,
} from './game';
import data from './puzzles.json';

const puzzles = data as unknown as BlunderPuzzle[];
const BACK_RANK = '6k1/1p3ppp/pq6/3n4/3P4/P4N2/1r3PPP/2Q1R1K1 w - - 0 24';
const sample = { best: ['e1e8'], played: 'f3g5', more: [{ reply: 'Kh7', best: ['c1c8'], san: 'Qc8' }] } as unknown as BlunderPuzzle;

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
  it('judges right, mine and wrong', () => {
    expect(judge(sample, 0, 'e1', 'e8')).toBe('right');
    expect(judge(sample, 0, 'f3', 'g5')).toBe('mine');
    expect(judge(sample, 0, 'h2', 'h3')).toBe('wrong');
    expect(judge(sample, 0, 'c1', 'c8', true)).toBe('right');
  });
  it('judges a later move against its own answer', () => {
    expect(judge(sample, 1, 'c1', 'c8')).toBe('right');
    expect(judge(sample, 1, 'e1', 'e8')).toBe('wrong');
    expect(judge(sample, 1, 'f3', 'g5')).toBe('wrong');
  });
  it('moves the rook too when castling', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(steps(fen, ['O-O', 'O-O-O']).map((s) => s.slides)).toEqual([
      [['e1', 'g1'], ['h1', 'f1']],
      [['e8', 'c8'], ['a8', 'd8']],
    ]);
  });
  it('numbers lines from either side', () => {
    expect(numbered(BACK_RANK, ['Ng5', 'Rb1', 'Qxb1'])).toBe('24. Ng5 Rb1 25. Qxb1');
    expect(numbered(BACK_RANK.replace(' w ', ' b '), ['Rb1', 'Qxb1', 'Qxb1'])).toBe('24... Rb1 25. Qxb1 Qxb1');
  });
});

describe('attempts', () => {
  const miss = (a = newAttempt('x'), n = MAX_TRIES) => {
    for (let i = 0; i < n; i++) a = applyVerdict(a, 'wrong', 'a2a3');
    return a;
  };
  it('pauses after three misses, and more tries keep it going', () => {
    const out = miss();
    expect(isOut(out)).toBe(true);
    expect(out.done).toBeNull();
    expect(applyVerdict(out, 'right', 'e1e8')).toBe(out);
    const more = moreTries(out);
    expect(triesLeft(more)).toBe(MAX_TRIES);
    expect(moreTries(more)).toBe(more);
    const solved = applyVerdict(miss(more, 1), 'right', 'e1e8');
    expect(solved.done).toBe('solved');
    expect(applyVerdict(solved, 'wrong', 'a2a3')).toBe(solved);
    expect(shareText('2026-12-22', solved)).toContain('solved, 4 misses');
  });
  it('takes several right moves, and a hint only covers one of them', () => {
    const first = applyVerdict({ ...newAttempt('x'), hint: true, hinted: true }, 'right', 'e1e8', 2);
    expect(first).toMatchObject({ step: 1, done: null, hint: false, hinted: true });
    expect(parseAttempt(JSON.stringify(first), 'x', 2)).toEqual(first);
    const done = applyVerdict(miss(first, 1), 'right', 'c1c8', 2);
    expect(done.done).toBe('solved');
    expect(shareText('2026-12-22', done, 2)).toContain('2 moves, 1 miss, with a hint\n🟥🟩🟩');
  });
  it('restores extra rounds, and saves from before they existed', () => {
    const a = miss(moreTries(miss()), 2);
    expect(parseAttempt(JSON.stringify(a), 'x')).toEqual(a);
    expect(triesLeft(parseAttempt('{"id":"x","wrong":["a2a3"],"hint":false,"done":null}', 'x'))).toBe(2);
  });
  it('restores only the same day and puzzle', () => {
    const a = applyVerdict(newAttempt('d1:p'), 'wrong', 'a2a3');
    expect(parseAttempt(JSON.stringify(a), 'd1:p').wrong).toHaveLength(1);
    expect(parseAttempt(JSON.stringify(a), 'd2:p').wrong).toHaveLength(0);
    expect(parseAttempt('nope', 'z')).toEqual(newAttempt('z'));
  });
  it('shares without giving the answer away', () => {
    const a = applyVerdict(applyVerdict(newAttempt('x'), 'wrong', 'a2a3'), 'right', 'e1e8');
    const t = shareText('2026-12-22', a);
    expect(t).toContain('solved, 1 miss');
    expect(t).toContain('🟥🟩');
    expect(t).not.toContain('e1e8');
  });
});

describe('puzzle file', () => {
  it('has puzzles with unique ids', () => {
    expect(puzzles.length).toBeGreaterThan(0);
    expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
  });
  it.each(puzzles.map((p) => [p.id, p] as const))('%s is playable', (_id, p) => {
    const from = (m: string) => [m.slice(0, 2), m.slice(2, 4)] as const;
    expect(tryMove(p.fen, ...from(p.best[0]))?.move.san).toBe(p.bestSan);
    for (const b of p.best) expect(tryMove(p.fen, ...from(b))).not.toBeNull();
    expect(p.best).not.toContain(p.played);
    expect(new Chess(p.fen).moves()).toContain(p.playedSan);
    expect(p.line[0]).toBe(p.bestSan);
    expect(moveCount(p)).toBeGreaterThanOrEqual(2);
    expect(sideToMove(p.prev.fen)).not.toBe(sideToMove(p.fen));
    const lead = steps(p.prev.fen, [p.prev.san])[0];
    expect(lead.fen).toBe(p.fen);
    expect(p.prev.move.slice(0, 4)).toBe(lead.from + lead.to);
    expect(steps(p.fen, p.line)).toHaveLength(p.line.length);
    expect(p.line.length).toBeGreaterThanOrEqual(p.more.length * 2 + 1);
    for (let i = 0; i < moveCount(p); i++) {
      const turn = turnAt(p, i);
      expect(sideToMove(turn.fen)).toBe(sideToMove(p.fen));
      expect(steps(turn.lead.fen, [turn.lead.san])[0].fen).toBe(turn.fen);
      expect(tryMove(turn.fen, ...from(turn.best[0]))?.move.san).toBe(turn.san);
      expect(turn.san).toBe(p.line[i * 2]);
      for (const b of turn.best) {
        expect(tryMove(turn.fen, ...from(b))).not.toBeNull();
        expect(b).not.toMatch(/[nbr]$/.test(b.slice(4)) ? /./ : /^$/);
      }
    }
    expect(steps(p.fen, [p.playedSan, ...p.punish])).toHaveLength(p.punish.length + 1);
    expect(p.chance[0]).toBeGreaterThan(p.chance[1]);
  });
});
