import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { movesToFind, steps } from '../blunder/game';
import { examples } from './examples';
import { LESSONS, nextLesson } from './lessons';
import lichess from './lichess.json';
import mineData from './mine.json';
import {
  GAPS, SIZE, bank, dueIds, finish, fresh, parse, pick, record, thisWeek,
  type LichessRow, type Mine, type State,
} from './trainer';

const mine = mineData as unknown as Mine[];
const rows = lichess as unknown as LichessRow[];
const b = bank(mine, rows);
const TODAY = '2026-12-30';
const at = (s: Partial<State>): State => ({ ...fresh(), ...s });
const playing = (s: State): State => ({ ...s, now: { lesson: 'reply', ids: ['a', 'b'], results: [], taught: true } });

describe('puzzle data', () => {
  const all = [...b.refs.map((r) => r.id), ...rows.map((r) => r[0]), ...LESSONS.flatMap((l) => examples(l.key, mine).map((p) => p.id))];
  it('has no duplicate ids', () => expect(new Set(b.refs.map((r) => r.id).concat(rows.map((r) => r[0]))).size).toBe(b.refs.length + rows.length));
  it('plays every puzzle through legally, from the move before it', () => {
    for (const p of [...b.refs.map((r) => r.id), ...rows.map((r) => r[0])].map((id) => b.get(id)!).concat(LESSONS.flatMap((l) => examples(l.key, mine)))) {
      expect(steps(p.prev.fen, [p.prev.san])[0].fen, p.id).toBe(p.fen);
      expect(steps(p.fen, p.line), p.id).toHaveLength(p.line.length);
      expect(Number.isInteger(movesToFind(p)), p.id).toBe(true);
      expect(new Chess(p.fen).moves({ verbose: true }).some((m) => m.san === p.line[0] && m.promotion && m.promotion !== 'q'), p.id).toBe(false);
    }
  });
  it('has examples for every lesson, and enough puzzles for several sessions', () => {
    expect(all.length).toBeGreaterThan(500);
    for (const l of LESSONS) {
      expect(examples(l.key, mine).length, l.key).toBeGreaterThan(0);
      expect(b.refs.filter((r) => r.themes.includes(l.key)).length, l.key).toBeGreaterThanOrEqual(8);
      expect(rows.filter((r) => r[5] === l.key).length, l.key).toBeGreaterThanOrEqual(80);
    }
  });
});

describe('sessions', () => {
  it('fills every lesson with distinct puzzles, mixing my games and Lichess', () => {
    for (const l of LESSONS) {
      const ids = pick(fresh(), l.key, TODAY, b.refs, rows);
      expect(new Set(ids).size).toBe(SIZE);
      expect(new Set(ids.map((id) => id.split('-')[0])).size).toBe(SIZE);
      expect(ids.filter((id) => b.get(id)!.mine).length).toBe(4);
      expect(ids.filter((id) => b.get(id)!.rating).length).toBe(4);
    }
  });
  it('brings back at most 3 due misses, first, and leaves the rest for later', () => {
    const ids = rows.slice(0, 5).map((r) => r[0]);
    const s = at({ box: Object.fromEntries(ids.map((id, i) => [id, { step: 0, due: i < 4 ? '2026-12-29' : '2027-01-05' }])) });
    expect(dueIds(s, TODAY)).toHaveLength(4);
    const got = pick(s, 'reply', TODAY, b.refs, rows);
    expect(got).toHaveLength(SIZE);
    expect(got.slice(0, 3).every((id) => ids.includes(id))).toBe(true);
    expect(got.slice(3).some((id) => ids.includes(id))).toBe(false);
  });
  it('uses new puzzles before repeating, and never runs dry', () => {
    let s = fresh();
    const seen = new Set<string>();
    for (let n = 0; n < 2; n++) {
      const ids = pick(s, 'forcing', TODAY, b.refs, rows);
      ids.forEach((id) => { expect(seen.has(id)).toBe(false); seen.add(id); });
      s = { ...s, seen: [...s.seen, ...ids] };
    }
    const everything = at({ seen: [...b.refs.map((r) => r.id), ...rows.map((r) => r[0])] });
    expect(pick(everything, 'pawn', TODAY, b.refs, rows)).toHaveLength(SIZE);
  });
  it('picks puzzles near my level', () => {
    const near = (level: number) => pick(at({ level }), 'trade', TODAY, b.refs, rows).flatMap((id) => b.get(id)!.rating ?? []);
    expect(Math.max(...near(1000))).toBeLessThan(Math.min(...near(1700)));
  });
});

describe('progress', () => {
  it('schedules a miss for tomorrow, then further out, then drops it', () => {
    let s = record(playing(fresh()), { id: 'a', clean: false, secs: 5 }, TODAY, 1300);
    expect(s.box.a).toEqual({ step: 0, due: '2026-12-31' });
    expect(s.level).toBeLessThan(1300);
    for (const gap of GAPS.slice(1)) {
      s = record(playing(s), { id: 'a', clean: true, secs: 5 }, TODAY);
      expect(s.box.a.due).toBe(gap === 3 ? '2027-01-02' : '2027-01-06');
    }
    expect(record(playing(s), { id: 'a', clean: true, secs: 5 }, TODAY).box).toEqual({});
  });
  it('keeps the level in range, and my own games never move it', () => {
    expect(record(playing(at({ level: 1900 })), { id: 'a', clean: true, secs: 5 }, TODAY, 1900).level).toBe(1900);
    expect(record(playing(fresh()), { id: 'a', clean: false, secs: 5 }, TODAY).level).toBe(1300);
  });
  it('counts a day once and moves to the next lesson', () => {
    const s = finish(finish(fresh(), TODAY), TODAY);
    expect(s.days).toEqual([TODAY]);
    expect(nextLesson(s.done).key).toBe(LESSONS[2].key);
    expect(nextLesson(LESSONS.length)).toBe(LESSONS[0]);
  });
  it('counts the week from Monday', () => {
    // 2026-12-30 is a Wednesday.
    expect(thisWeek(['2026-12-27', '2026-12-28', '2026-12-30'], TODAY)).toBe(2);
    expect(thisWeek(['2026-12-28', '2027-01-03'], '2027-01-03')).toBe(2);
  });
  it('reads a save back, and survives junk', () => {
    const s = record(playing(fresh()), { id: 'a', clean: false, secs: 5 }, TODAY, 1300);
    expect(parse(JSON.stringify(s), () => true)).toEqual(s);
    expect(parse(JSON.stringify(s), () => false)).toMatchObject({ box: {}, now: null });
    for (const junk of [null, '', '{', '[]', '{"level":"x","days":3,"box":{"a":null},"now":{"ids":[]}}']) expect(parse(junk, () => true)).toEqual(fresh());
  });
});
