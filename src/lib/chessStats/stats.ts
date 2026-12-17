/** Aggregations behind the /chess dashboard. Pure functions over slim games. */

import type { Color, Game, Outcome, TimeClass } from './parse';

export type Record3 = { w: number; d: number; l: number; n: number };

export const emptyRecord = (): Record3 => ({ w: 0, d: 0, l: 0, n: 0 });

export function add(rec: Record3, o: Outcome): Record3 {
  rec.n++;
  if (o === 'win') rec.w++;
  else if (o === 'draw') rec.d++;
  else rec.l++;
  return rec;
}

export function record(games: Game[]): Record3 {
  const r = emptyRecord();
  for (const g of games) add(r, g.result);
  return r;
}

/** Points per game as a 0–100 percentage: a draw counts half. */
export function scorePct(r: Record3): number {
  return r.n ? ((r.w + r.d / 2) / r.n) * 100 : 0;
}

export function winPct(r: Record3): number {
  return r.n ? (r.w / r.n) * 100 : 0;
}

// ── filters ────────────────────────────────────────────────────

export type RangeKey = 'all' | '365' | '90' | '30';
export type TcKey = 'all' | TimeClass;

export function filterGames(
  games: Game[],
  { tc, range, now }: { tc: TcKey; range: RangeKey; now: number },
): Game[] {
  const since = range === 'all' ? 0 : now - Number(range) * 86400;
  return games.filter((g) => (tc === 'all' || g.tc === tc) && g.end >= since);
}

// ── breakdowns ─────────────────────────────────────────────────

export function byColor(games: Game[]): Record<Color, Record3> {
  const out = { white: emptyRecord(), black: emptyRecord() };
  for (const g of games) add(out[g.color], g.result);
  return out;
}

export type Count = { key: string; n: number };

/** How my wins and losses ended, most common first. Draws come back separately. */
export function endings(games: Game[]): { win: Count[]; loss: Count[]; draw: Count[] } {
  const tally = { win: new Map<string, number>(), loss: new Map<string, number>(), draw: new Map<string, number>() };
  for (const g of games) tally[g.result].set(g.how, (tally[g.result].get(g.how) ?? 0) + 1);
  const sort = (m: Map<string, number>) =>
    [...m].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
  return { win: sort(tally.win), loss: sort(tally.loss), draw: sort(tally.draw) };
}

export type OpeningRow = { family: string; color: Color; rec: Record3 };

/** Opening families I've played at least `min` times, by color, most played first. */
export function openings(games: Game[], min = 3): OpeningRow[] {
  const map = new Map<string, OpeningRow>();
  for (const g of games) {
    if (g.family === 'Unknown') continue;
    const key = `${g.color}|${g.family}`;
    let row = map.get(key);
    if (!row) {
      row = { family: g.family, color: g.color, rec: emptyRecord() };
      map.set(key, row);
    }
    add(row.rec, g.result);
  }
  return [...map.values()]
    .filter((r) => r.rec.n >= min)
    .sort((a, b) => b.rec.n - a.rec.n || scorePct(b.rec) - scorePct(a.rec));
}

export type RatingPoint = { t: number; rating: number };

/**
 * Rated-game rating history per time class, one point per calendar day (the
 * rating after the day's last game) so a 40-game binge doesn't spike the line.
 */
export function ratingSeries(games: Game[], tz?: string): Partial<Record<TimeClass, RatingPoint[]>> {
  const out: Partial<Record<TimeClass, RatingPoint[]>> = {};
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const lastByDay = new Map<string, { tc: TimeClass; t: number; rating: number }>();
  for (const g of games) {
    if (!g.rated || !g.myRating) continue;
    const day = fmt.format(new Date(g.end * 1000));
    lastByDay.set(`${g.tc}|${day}`, { tc: g.tc, t: g.end, rating: g.myRating });
  }
  for (const p of [...lastByDay.values()].sort((a, b) => a.t - b.t)) {
    (out[p.tc] ??= []).push({ t: p.t, rating: p.rating });
  }
  return out;
}

export type MonthRow = { month: string; rec: Record3 };

/** Games per calendar month (YYYY-MM), oldest first, with empty months filled in. */
export function monthly(games: Game[], tz?: string): MonthRow[] {
  if (!games.length) return [];
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' });
  const key = (t: number) => fmt.format(new Date(t * 1000)).slice(0, 7);
  const map = new Map<string, Record3>();
  for (const g of games) {
    const k = key(g.end);
    add(map.get(k) ?? map.set(k, emptyRecord()).get(k)!, g.result);
  }
  const keys = [...map.keys()].sort();
  const [y0, m0] = keys[0].split('-').map(Number);
  const [y1, m1] = keys[keys.length - 1].split('-').map(Number);
  const out: MonthRow[] = [];
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((m = 1), y++) : m++) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ month: k, rec: map.get(k) ?? emptyRecord() });
  }
  return out;
}

export type Bucket = { label: string; rec: Record3 };

const PARTS: { label: string; from: number; to: number }[] = [
  { label: 'Late night', from: 0, to: 5 },
  { label: 'Morning', from: 6, to: 11 },
  { label: 'Afternoon', from: 12, to: 17 },
  { label: 'Evening', from: 18, to: 23 },
];

function hourOf(t: number, tz?: string): number {
  const h = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(
    new Date(t * 1000),
  );
  return Number(h) % 24;
}

export function byTimeOfDay(games: Game[], tz?: string): Bucket[] {
  const out = PARTS.map((p) => ({ label: p.label, rec: emptyRecord() }));
  for (const g of games) {
    const h = hourOf(g.end, tz);
    const i = PARTS.findIndex((p) => h >= p.from && h <= p.to);
    add(out[i].rec, g.result);
  }
  return out;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function byWeekday(games: Game[], tz?: string): Bucket[] {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' });
  const out = DAYS.map((label) => ({ label, rec: emptyRecord() }));
  for (const g of games) add(out[DAYS.indexOf(fmt.format(new Date(g.end * 1000)))].rec, g.result);
  // Monday-first reads more naturally for a work week.
  return [...out.slice(1), out[0]];
}

const GAPS: { label: string; lo: number; hi: number }[] = [
  { label: '200+ lower', lo: -Infinity, hi: -200 },
  { label: '100–200 lower', lo: -200, hi: -100 },
  { label: '25–100 lower', lo: -100, hi: -25 },
  { label: 'Even (±25)', lo: -25, hi: 25 },
  { label: '25–100 higher', lo: 25, hi: 100 },
  { label: '100–200 higher', lo: 100, hi: 200 },
  { label: '200+ higher', lo: 200, hi: Infinity },
];

/** Score against opponents grouped by how much higher or lower they were rated than me. */
export function byRatingGap(games: Game[]): Bucket[] {
  const out = GAPS.map((b) => ({ label: b.label, rec: emptyRecord() }));
  for (const g of games) {
    if (!g.myRating || !g.oppRating) continue;
    const gap = g.oppRating - g.myRating;
    const i = GAPS.findIndex((b) => gap > b.lo && gap <= b.hi) ;
    add(out[i === -1 ? 3 : i].rec, g.result);
  }
  return out;
}

export type Streaks = { current: { result: Outcome; n: number } | null; longestWin: number; longestLoss: number };

export function streaks(games: Game[]): Streaks {
  let longestWin = 0;
  let longestLoss = 0;
  let run = 0;
  let prev: Outcome | null = null;
  for (const g of games) {
    run = g.result === prev ? run + 1 : 1;
    prev = g.result;
    if (prev === 'win') longestWin = Math.max(longestWin, run);
    if (prev === 'loss') longestLoss = Math.max(longestLoss, run);
  }
  return { current: prev ? { result: prev, n: run } : null, longestWin, longestLoss };
}

export type OpponentRow = { opp: string; rec: Record3 };

/** Opponents I've met at least `min` times, most games first. */
export function rivals(games: Game[], min = 3): OpponentRow[] {
  const map = new Map<string, Record3>();
  for (const g of games) {
    const k = g.opp.toLowerCase();
    add(map.get(k) ?? map.set(k, emptyRecord()).get(k)!, g.result);
  }
  const names = new Map(games.map((g) => [g.opp.toLowerCase(), g.opp]));
  return [...map]
    .filter(([, rec]) => rec.n >= min)
    .map(([k, rec]) => ({ opp: names.get(k)!, rec }))
    .sort((a, b) => b.rec.n - a.rec.n || a.rec.w - b.rec.w);
}

export function averageAccuracy(games: Game[]): { avg: number; n: number } | null {
  const xs = games.map((g) => g.accuracy).filter((a): a is number => typeof a === 'number');
  if (!xs.length) return null;
  return { avg: xs.reduce((s, a) => s + a, 0) / xs.length, n: xs.length };
}

/** The highest-rated opponent I've beaten in a rated game. */
export function bestWin(games: Game[]): Game | null {
  let best: Game | null = null;
  for (const g of games) {
    if (g.result === 'win' && g.rated && (!best || g.oppRating > best.oppRating)) best = g;
  }
  return best;
}

export function averageLength(games: Game[]): number {
  const xs = games.filter((g) => g.moves > 0);
  return xs.length ? xs.reduce((s, g) => s + g.moves, 0) / xs.length : 0;
}

// ── activity (calendar + heatmaps) ─────────────────────────────

const ymd = (tz?: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Games per local calendar day, keyed YYYY-MM-DD. */
export function dailyCounts(games: Game[], tz?: string): Map<string, number> {
  const fmt = ymd(tz);
  const out = new Map<string, number>();
  for (const g of games) {
    const k = fmt.format(new Date(g.end * 1000));
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

export type ActivityMonth = { month: string; byTc: Record<TimeClass, number>; games: number; days: number };

/** Per month: games by time control, plus distinct days played. Empty months filled in. */
export function monthlyActivity(games: Game[], tz?: string): ActivityMonth[] {
  if (!games.length) return [];
  const fmt = ymd(tz);
  const map = new Map<string, { byTc: Record<TimeClass, number>; days: Set<string> }>();
  for (const g of games) {
    const day = fmt.format(new Date(g.end * 1000));
    const m = day.slice(0, 7);
    let row = map.get(m);
    if (!row) map.set(m, (row = { byTc: { rapid: 0, blitz: 0, bullet: 0, daily: 0 }, days: new Set() }));
    row.byTc[g.tc]++;
    row.days.add(day);
  }
  const keys = [...map.keys()].sort();
  const [y0, m0] = keys[0].split('-').map(Number);
  const [y1, m1] = keys[keys.length - 1].split('-').map(Number);
  const out: ActivityMonth[] = [];
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((m = 1), y++) : m++) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    const row = map.get(k);
    const byTc = row?.byTc ?? { rapid: 0, blitz: 0, bullet: 0, daily: 0 };
    out.push({ month: k, byTc, games: byTc.rapid + byTc.blitz + byTc.bullet + byTc.daily, days: row?.days.size ?? 0 });
  }
  return out;
}

/** 7×24 game counts, rows Monday→Sunday, columns hour 0→23, in local time. */
export function weekHourGrid(games: Game[], tz?: string): number[][] {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', hourCycle: 'h23' });
  const order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const grid = order.map(() => Array<number>(24).fill(0));
  for (const g of games) {
    const parts = fmt.formatToParts(new Date(g.end * 1000));
    const wd = parts.find((p) => p.type === 'weekday')!.value;
    const h = Number(parts.find((p) => p.type === 'hour')!.value) % 24;
    grid[order.indexOf(wd)][h]++;
  }
  return grid;
}
