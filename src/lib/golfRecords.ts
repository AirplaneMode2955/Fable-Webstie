/* What the shared Retro Open board will accept. The game sends hole ids and scores;
   the score against par is worked out here, never trusted from the browser. */
export const COURSES: Record<number, string> = { 9: 'Utah Open', 6: 'Beach Open', 7: 'The Wonders', 8: 'Neon Open', 10: 'Random 9', 20: 'The Major', 40: 'Weekly' };
export const WEEKLY = 40;
/** The table's Course name for people who beat the last head in match play. */
export const BOSS = 'Beat the Boss';
export const BOARD_SIZE = 5;
export const WEEKLY_SIZE = 10;

const UTAH = [4, 3, 5, 4, 3, 4, 5, 3, 4, 3, 5, 4, 4, 3, 4, 4, 3, 5, 4, 3];
const FANTASY = [5, 4, 4, 4, 4, 3, 3, 3, 4, 4, 5, 3, 4, 4, 4, 3, 4, 3, 5, 5, 4, 4, 3, 4, 5, 3, 4, 4, 3, 5];
const BEACH = [7, 8, 9, 10, 11, 12];
const WONDERS = [13, 14, 15, 16, 17, 18, 19];
const NEON = [21, 22, 23, 24, 25, 26, 27, 28, 29];
export const MAJOR = [1112, 1040, 1021, 1153, 1190, 1062, 1161, 1183, 1082];
const MAJOR_PAR = [4, 3, 4, 4, 3, 4, 3, 4, 4];

const TIGHT = [2, 6, 10], SOFT = [0, 3, 12];

/* The Weekly. The game deals nine holes per week from these same numbers (weekHoles in the game file). */
const LAUNCH = Date.UTC(2026, 11, 28), WEEK_MS = 7 * 864e5, SLACK = 14 * 36e5;
const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export function weekHoles(w: number): number[] {
  const r = seeded(w * 104729 + 57), c = () => Math.floor(r() * 4);
  const mix = (l: number[]) => {
    l = [...l];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  };
  const all = mix(UTAH.map((_, i) => i));
  return mix([
    ...all.slice(0, 4),
    ...all.slice(4).filter(n => !SOFT.includes(n)).slice(0, 1).map(n => 1000 + n * 10 + c()),
    ...mix(BEACH).slice(0, 2).map(i => 100 + i * 10 + c()),
    ...mix(WONDERS).slice(0, 1).map(i => 100 + i * 10 + c()),
    ...mix([0, 1, 2, 3, 4, 5, 6]).slice(0, 1).map(i => 100 + i * 10 + c()),
  ]);
}
/** Weeks that are being played somewhere on Earth right now. The game goes by the player's own calendar. */
export function openWeeks(now = Date.now()): number[] {
  const at = (t: number) => Math.max(1, Math.floor((t - LAUNCH) / WEEK_MS) + 1);
  return [...new Set([at(now - SLACK), at(now + SLACK)])];
}

/* The trick shot of the day: how many inches from the cup, and which of the five balls did it. */
export const TRICK = 'Trick Shot', TRICK_SIZE = 10;
export type Trick = { n: string; d: number; b: number };
/** Day numbers that are today somewhere on Earth. Day 1 is the day The Daily and The Weekly both began. */
export function openDays(now = Date.now()): number[] {
  const at = (t: number) => Math.floor((t - LAUNCH) / 864e5) + 1;
  return [...new Set([at(now - SLACK), at(now + SLACK)])].filter(d => d > 0);
}
/** The number the table sorts by, closest first and then the earlier ball. Null if it could not be real. */
export function trickRank(d: unknown, b: unknown): number | null {
  return Number.isInteger(d) && Number.isInteger(b) && Number(d) >= 0 && Number(d) < 9999 && Number(b) >= 1 && Number(b) <= 5 ? Number(d) * 10 + Number(b) : null;
}
export const trickCard = (day: number, d: number, b: number) => `day${day}|${d}.${b}`;
export function readTrick(v: unknown): { day: number; d: number; b: number } | null {
  const m = /^day(\d+)\|(\d+)\.([1-5])$/.exec(String(v ?? ''));
  return m ? { day: +m[1], d: +m[2], b: +m[3] } : null;
}

export type Row = { n: string; r: number; h: number[]; s: number[]; g?: string };

const base = (id: number) => (id < 100 ? id : id - (id % 10));

/** Par for a hole id on a course, or null when that hole is not played there. */
export function parFor(course: number, id: number, i: number): number | null {
  if (!Number.isInteger(id) || id < 0) return null;
  if (course === 20) return MAJOR[i] === id ? MAJOR_PAR[i] : null;
  if (id >= 1000) {
    const n = Math.floor((id - 1000) / 10);
    return (course === WEEKLY || course === 30) && id % 10 < 4 && UTAH[n] ? (TIGHT.includes(n) ? 4 : UTAH[n]) : null;
  }
  if (id < 100) return course === 6 || course === 7 || course === 8 ? null : UTAH[id] ?? null;
  const f = Math.floor((id - 100) / 10);
  if (id % 10 > 3 || f >= FANTASY.length || course === 9) return null;
  if (course === 6 && BEACH[i] !== f) return null;
  if (course === 7 && WONDERS[i] !== f) return null;
  if (course === 8 && NEON[i] !== f) return null;
  return FANTASY[f];
}

/** Score against par, or null if the card could not have come from a real round. */
export function toPar(course: number, holes: unknown, scores: unknown, week = 0): number | null {
  if (!COURSES[course] || !Array.isArray(holes) || !Array.isArray(scores)) return null;
  const want = course === 6 ? 6 : course === 7 ? 7 : 9;
  if (holes.length !== want || scores.length !== want || new Set(holes.map(Number).map(base)).size !== want) return null;
  if (course === WEEKLY && weekHoles(week).join() !== holes.join()) return null;
  let sum = 0;
  for (let i = 0; i < want; i++) {
    const par = parFor(course, holes[i], i), s = scores[i];
    if (par === null || !Number.isInteger(s) || s < Math.max(1, par - 3) || s > par * 2) return null;
    sum += s - par;
  }
  return sum;
}

/* The boss match: nine holes of these pars, holes 3 to 8 nasty, then nasty par 4s until somebody wins one. */
const BOSS_PAR = [4, 5, 4, 3, 4, 4, 3, 4, 5];
/** He birdies every hole, so the scores alone say who won. Returns shots against par and how the match ended, or null if it was not a win. */
export function bossWin(holes: unknown, scores: unknown): { rel: number; say: string } | null {
  if (!Array.isArray(holes) || !Array.isArray(scores) || holes.length !== scores.length || holes.length < 5 || holes.length > 30) return null;
  let up = 0, rel = 0;
  for (let i = 0; i < holes.length; i++) {
    const id = holes[i], s = scores[i], par = parFor(30, id, i), nasty = id >= 1000;
    if (par === null || nasty !== (i > 1 && i !== 8) || id >= 100 && !nasty) return null;
    // a nasty par 5 plays as a par 4, so either one can sit in a par 4 spot
    if (i < 9 ? par !== BOSS_PAR[i] && !(nasty && BOSS_PAR[i] === 5 && par === 4) : par !== 4) return null;
    if (!Number.isInteger(s) || s < Math.max(1, par - 3) || s > par * 2) return null;
    up += Math.sign(par - 1 - s); rel += s - par;
    const left = Math.max(0, 8 - i);
    if (Math.abs(up) > left) return up > 0 && i === holes.length - 1 ? { rel, say: left ? `${up} AND ${left}` : `${up} UP` } : null;
  }
  return null;
}
/** Everyone on the boss list: first one to do it first, and only their first win. */
export const BOSS_SIZE = 200, BOSS_HOURLY = 12;
export type Winner = { n: string; say: string; r: number; at: string };

const RUDE = ['FUCK', 'SHIT', 'CUNT', 'BITCH', 'NIGG', 'FAGG', 'FAGOT', 'RAPE', 'NAZI', 'HITLER', 'PENIS', 'VAGINA', 'PUSSY', 'WHORE', 'SLUT', 'COCK', 'DICK', 'RETARD', 'KKK'];

/** Names not fit for a public board, look-alike digits included. Play Me in Chess uses it too. */
export function isRude(name: string): boolean {
  const flat = name.toUpperCase().replace(/0/g, 'O').replace(/[1!]/g, 'I').replace(/3/g, 'E').replace(/[4@]/g, 'A').replace(/[5$]/g, 'S').replace(/[^A-Z]/g, '');
  return RUDE.some(w => flat.includes(w));
}

/** Ten letters or numbers, or null if it is empty or not fit for the board. */
export function boardName(v: unknown): string | null {
  const n = String(typeof v === 'string' ? v : '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, 10).trim();
  return !n || isRude(n) ? null : n;
}

/** A round's shots, as the game packs them, or '' if they do not fit the card. The game reads them again just as carefully before it draws anything. */
export function ghostOf(g: unknown, scores: number[]): string {
  if (typeof g !== 'string' || g.length > 6000 || !/^[0-9a-z,;!-]+$/.test(g)) return '';
  const holes = g.split('!');
  return holes.length === scores.length && holes.every((h, i) => {
    const l = h.split(';');
    return l.length <= scores[i] && l.every(q => { const n = q.split(',').length; return n >= 9 && n % 4 === 1; });
  }) ? g : '';
}

/** Holes, scores, and for The Weekly the shots themselves. */
export const packCard = (h: number[], s: number[], g = '') => h.join('.') + '|' + s.join('.') + (g ? '|' + g : '');
export function unpackCard(v: unknown): { h: number[]; s: number[] } {
  const [h, s] = String(v ?? '').split('|').slice(0, 2).map(p => p.split('.').map(Number));
  return h && s && h.length === s.length && [...h, ...s].every(Number.isInteger) ? { h, s } : { h: [], s: [] };
}
/** The shots on a stored card, if it has any. */
export const cardGhost = (v: unknown) => ghostOf(String(v ?? '').split('|')[2], unpackCard(v).s);
