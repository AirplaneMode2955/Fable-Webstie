import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { arcadeGames } from './arcadeGames';
import { dailies, retroDay, todayStatus } from './dailies';

const reader = (o: Record<string, unknown>) => (k: string) => (k in o ? JSON.stringify(o[k]) : null);
const hist = (...days: string[]) => ({ history: Object.fromEntries(days.map((d) => [d, { score: 3 }])) });

describe('today shelf', () => {
  it('every daily is a real game that is not archived', () => {
    for (const d of dailies) expect(arcadeGames.find((g) => g.slug === d.slug && !g.archived), d.slug).toBeTruthy();
  });

  it('reads the save of every game', () => {
    const day = '2027-01-05';
    const read = reader({
      'retro-open-days': { [retroDay(day)]: 2 },
      'blunder:v1': hist(day),
      'brilliant:streak': hist(day),
      'birthdle_state_2027-1-5': { finished: true, won: false, guesses: [] },
      'tabletalk:v1': hist(day),
      'gutcheck:v1': hist(day),
    });
    expect(todayStatus(read, day)).toEqual({ done: dailies.map((d) => d.slug), streak: 1 });
  });

  it('counts retro open days the way the game does', () => {
    expect(retroDay('2026-12-28')).toBe(1);
    expect(retroDay('2027-01-01')).toBe(5);
    expect(readFileSync('public/arcade/retro-open/index.html', 'utf8')).toContain('LAUNCH=Date.UTC(2026,11,28)');
  });

  it('a half finished game is not done', () => {
    expect(todayStatus(reader({ 'birthdle_state_2027-1-5': { finished: false } }), '2027-01-05').done).toEqual([]);
  });

  it('one streak runs across different games, and today not being played yet does not end it', () => {
    const read = reader({ 'gutcheck:v1': hist('2026-12-31'), 'tabletalk:v1': hist('2027-01-01'), 'blunder:v1': hist('2026-12-29') });
    expect(todayStatus(read, '2027-01-02')).toEqual({ done: [], streak: 2 });
    expect(todayStatus(read, '2027-01-01')).toEqual({ done: ['table-talk'], streak: 2 });
    expect(todayStatus(read, '2027-01-03').streak).toBe(0);
  });

  it('survives junk saves', () => {
    const junk = () => '{nope';
    expect(todayStatus(junk, '2027-01-01')).toEqual({ done: [], streak: 0 });
  });
});
