import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { steps } from '../blunder/game';
import { examples } from './examples';
import lichess from './mates-lichess.json';
import mineData from './mates-mine.json';
import { MATES, MIX, afterMate, nextMate } from './mates';
import { PATTERNS, patternOf } from './patterns';
import { MATE_LEVEL, SIZE, bank, fresh, pick, pickMix, practiced, type LichessRow, type Mine } from './trainer';

const rows = lichess as unknown as LichessRow[];
const b = bank(mineData as unknown as Mine[], rows);
const TODAY = '2026-12-31';

/** Every first move that forces mate in n. */
function forces(fen: string, n: number): string[] {
  const c = new Chess(fen);
  return c.moves().filter((m) => {
    c.move(m);
    const ok = c.isCheckmate() || (n > 1 && !c.isGameOver() && c.moves().every((r) => {
      c.move(r);
      const hit = forces(c.fen(), n - 1).length > 0;
      c.undo();
      return hit;
    }));
    c.undo();
    return ok;
  });
}

describe('pattern lessons', () => {
  for (const m of MATES) {
    it(`${m.key}: both boards end in the pattern, with one way in`, () => {
      const [a, b] = examples(m.key, []);
      for (const p of [a, b]) {
        expect(steps(p.prev.fen, [p.prev.san])[0].fen).toBe(p.fen);
        expect(patternOf(steps(p.fen, p.line).at(-1)!.fen), p.id).toBe(m.key);
        expect(forces(p.fen, (p.line.length + 1) / 2), p.id).toEqual([p.line[0]]);
      }
      expect(a.line).toHaveLength(1);
      expect(b.line).toHaveLength(3);
    });
  }
  it('teaches two patterns, then mixes, and covers them all', () => {
    const course = Array.from({ length: 15 }, (_, i) => nextMate(i));
    expect(course.filter((l) => l === MIX)).toHaveLength(5);
    expect(new Set(course).size).toBe(MATES.length + 1);
    expect(course[2]).toBe(MIX);
    expect(nextMate(15)).toBe(course[0]);
  });
});

describe('mate puzzles', () => {
  const ids = [...b.refs.map((r) => r.id), ...rows.map((r) => r[0])];
  it('all end in the pattern they are filed under', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of ids.map((id) => b.get(id)!)) {
      expect(steps(p.prev.fen, [p.prev.san])[0].fen, p.id).toBe(p.fen);
      expect(patternOf(steps(p.fen, p.line).at(-1)!.fen), p.id).toBe(p.pattern);
      expect(afterMate(p)).toContain(MATES.find((m) => m.key === p.pattern)!.seen);
    }
  });
  it('fill two sessions of every pattern without a repeat', () => {
    for (const { key } of MATES) {
      const first = pick(fresh(MATE_LEVEL), key, TODAY, b.refs, rows);
      const second = pick({ ...fresh(MATE_LEVEL), seen: first }, key, TODAY, b.refs, rows);
      expect(new Set([...first, ...second]).size, key).toBe(2 * SIZE);
      expect([...first, ...second].every((id) => b.get(id)!.pattern === key)).toBe(true);
    }
  });
});

describe('mixed review', () => {
  const kinds = (got: string[]) => new Set(got.map((id) => b.get(id)!.pattern));
  it('uses every pattern until three are practiced, then only those', () => {
    const got = pickMix(fresh(MATE_LEVEL), TODAY, b.refs, rows);
    expect(new Set(got).size).toBe(SIZE);
    expect(kinds(got).size).toBe(SIZE);
    const three = PATTERNS.slice(0, 3);
    const seen = three.map((p) => rows.find((r) => r[5] === p)![0]);
    const s = { ...fresh(MATE_LEVEL), seen };
    expect(practiced(s, (id) => b.get(id)?.pattern)).toEqual(three);
    const mixed = pickMix(s, TODAY, b.refs, rows);
    expect(new Set(mixed).size).toBe(SIZE);
    expect([...kinds(mixed)].sort()).toEqual([...three].sort());
  });
  it('brings back misses that are due, and leaves the others alone', () => {
    const [due, later] = rows.map((r) => r[0]);
    const box = { [due]: { step: 0, due: TODAY }, [later]: { step: 1, due: '2027-01-05' } };
    const got = pickMix({ ...fresh(MATE_LEVEL), seen: [due, later], box }, TODAY, b.refs, rows);
    expect(got).toContain(due);
    expect(got).not.toContain(later);
    expect(new Set(got).size).toBe(SIZE);
  });
});
