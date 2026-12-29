/**
 * The "Today" shelf on /play: every daily game, whether today's is done, and one
 * streak across all of them. Each game keeps its own save in this browser; this
 * only reads those saves, so nothing here can break a game.
 */
import { addDays, dayKey, keyToDate, parseState } from './tableTalk/game';

/** Reads one saved value, or null. localStorage.getItem in the browser, a plain map in tests. */
export type Read = (key: string) => string | null;

export type Daily = { slug: string; title: string; hook: string; done: (read: Read, day: string) => boolean };

const parse = (raw: string | null): unknown => {
  try {
    return JSON.parse(raw ?? 'null');
  } catch {
    return null;
  }
};

/** The games on this site share one save shape: history, keyed by YYYY-MM-DD. */
const inHistory = (key: string) => (read: Read, day: string) => Boolean(parseState(read(key)).history[day]);

/** Retro Open numbers its days. Day 1 is LAUNCH in public/arcade/retro-open/index.html. */
export function retroDay(day: string): number {
  const d = keyToDate(day);
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 28)) / 864e5) + 1;
}

export const dailies: Daily[] = [
  {
    slug: 'retro-open',
    title: 'Retro Open',
    hook: 'Three brutal holes',
    done: (read, day) => {
      const days = parse(read('retro-open-days'));
      return Boolean(days && typeof days === 'object' && (days as Record<string, unknown>)[retroDay(day)] != null);
    },
  },
  { slug: 'blunder-of-the-day', title: 'Blunder of the Day', hook: 'Fix my worst move', done: inHistory('blunder:v1') },
  { slug: 'brilliant-moves', title: 'Brilliant Moves', hook: 'Find my best sacrifice', done: inHistory('brilliant:streak') },
  {
    slug: 'birthdle',
    title: 'Birthdle',
    hook: 'Guess a famous birthday',
    done: (read, day) => {
      const [y, m, d] = day.split('-').map(Number);
      const s = parse(read(`birthdle_state_${y}-${m}-${d}`)) as { finished?: unknown } | null;
      return s?.finished === true;
    },
  },
  { slug: 'table-talk', title: 'Table Talk', hook: 'Rank five football clubs', done: inHistory('tabletalk:v1') },
  { slug: 'gut-check', title: 'Gut Check', hook: 'Which headline won?', done: inHistory('gutcheck:v1') },
];

/** Which games are done today, and how many days in a row at least one has been. Today only adds to a streak, it never breaks one. */
export function todayStatus(read: Read, today: string = dayKey()): { done: string[]; streak: number } {
  const any = (day: string) => dailies.some((g) => g.done(read, day));
  const done = dailies.filter((g) => g.done(read, today)).map((g) => g.slug);
  let streak = done.length ? 1 : 0;
  for (let day = addDays(today, -1); any(day); day = addDays(day, -1)) streak++;
  return { done, streak };
}
