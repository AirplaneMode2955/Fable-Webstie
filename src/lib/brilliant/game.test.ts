import { describe, expect, it } from 'vitest';
import { applyVerdict, sideToMove, steps, tryMove } from '../blunder/game';
import { endsInMate, judge, newTry, owesWhy, parseTry, shareText, type BrilliantPuzzle } from './game';
import { Chess } from 'chess.js';
import data from './puzzles.json';

const puzzles = data as unknown as BrilliantPuzzle[];
const p = puzzles[0];
const line = steps(p.fen, p.line);
const uci = (i: number) => [line[i].from, line[i].to] as const;

describe('a try', () => {
  it('asks why once the brilliant move is found, and only then', () => {
    const t = newTry(p.id);
    expect(owesWhy(t)).toBe(false);
    const hit = { ...t, ...applyVerdict(t, judge(p, 0, line[0], ...uci(0)), false) };
    expect(owesWhy(hit)).toBe(true);
    expect(owesWhy({ ...hit, why: 0 })).toBe(false);
    expect(owesWhy({ ...hit, done: 'missed' })).toBe(false);
  });
  it('counts any checkmate as right', () => {
    expect(judge(p, 0, line[0], 'a1', 'a1', true)).toBe('right');
    expect(judge(p, 0, line[0], 'a1', 'a1')).toBe('wrong');
  });
  it('survives a refresh, and starts fresh on another day or with junk', () => {
    const id = `2026-12-24:${p.id}`;
    const t = { ...newTry(id), marks: 'xo', why: 1 };
    expect(parseTry(JSON.stringify(t), id, p)).toEqual(t);
    expect(parseTry(JSON.stringify(t), `2026-12-25:${p.id}`, p)).toEqual(newTry(`2026-12-25:${p.id}`));
    expect(parseTry(JSON.stringify({ ...t, why: 9 }), id, p).why).toBeNull();
    for (const junk of [null, 'nope', 'null', '[]']) expect(parseTry(junk, id, p)).toEqual(newTry(id));
  });
  it('never gives the move away when shared', () => {
    const t = { ...newTry(p.id), marks: 'xoo', why: p.why.answer, done: 'solved' as const };
    const text = shareText('2026-12-24', p, t);
    expect(text).toContain('🟥🟩🟩🧠');
    expect(text).not.toContain(p.line[0]);
  });
});

describe('puzzle file', () => {
  it('has unique ids', () => {
    expect(new Set(puzzles.map((q) => q.id)).size).toBe(puzzles.length);
  });
  it.each(puzzles.map((q) => [q.id, q] as const))('%s is playable', (_id, q) => {
    const all = steps(q.fen, q.line);
    expect(all.map((s) => s.san)).toEqual(q.line);
    expect(q.line.length % 2).toBe(1);
    // The board can only promote to a queen, so every move to find has to be playable on it.
    all.forEach((s, i) => {
      if (i % 2 === 0) expect(tryMove(i ? all[i - 1].fen : q.fen, s.from, s.to)?.fen).toBe(s.fen);
    });
    expect(endsInMate(q)).toBe(new Chess(all[all.length - 1].fen).isCheckmate());
    expect(steps(q.fen, q.game).map((s) => s.san)).toEqual(q.game);
    expect(q.game[0]).toBe(q.line[0]); // the answer is the move I played
    for (const m of q.also) expect(m).not.toBe(all[0].from + all[0].to);
    const lead = steps(q.prev.fen, [q.prev.san])[0];
    expect(lead.fen).toBe(q.fen);
    expect(sideToMove(q.prev.fen)).not.toBe(sideToMove(q.fen));
    expect(q.why.options).toHaveLength(3);
    expect(new Set(q.why.options).size).toBe(3);
    expect(q.why.options[q.why.answer]).toBeTruthy();
    expect(q.why.because).toBeTruthy();
  });
});
