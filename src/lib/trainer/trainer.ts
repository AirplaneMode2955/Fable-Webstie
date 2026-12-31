/**
 * Chess trainer (/chess/train): pure logic. No React, no DOM, no storage.
 * A session is one short lesson and then SIZE puzzles: misses that are due again, my own games,
 * then Lichess puzzles near my level. Data is built offline by scripts/trainer.
 */
import { Chess } from 'chess.js';
import { addDays, keyToDate } from '../tableTalk/game';
import { PATTERNS, type Pattern } from './patterns';

/** The daily lessons, the mating patterns, and 'mix': mates without being told which pattern. */
export type Theme = 'reply' | 'trade' | 'pawn' | 'ahead' | 'forcing' | 'opening' | Pattern | 'mix';

export type Puzzle = {
  id: string;
  /** The position to solve, and the move that led to it. */
  fen: string;
  prev: { fen: string; move: string; san: string };
  /** SAN: my move, their reply, my move... Ends on mine. */
  line: string[];
  /** First moves about as good, as from+to. */
  also: string[];
  /** What I played in the real game, as from+to. Empty when it isn't my game, or isn't my move. */
  played: string;
  /** Whose seat the board is seen from. */
  seat: 'w' | 'b';
  /** Lichess puzzles only. */
  rating?: number;
  tags: string[];
  /** The lesson it belongs to, for mating patterns. */
  pattern?: Theme;
  mine?: Mine;
  /** Find the opponent's answer to my mistake, instead of my better move. */
  reply?: boolean;
};

/** One of my mistakes, as scripts/trainer/games.mjs writes it. */
export type Mine = {
  id: string;
  fen: string;
  prev: { fen: string; move: string; san: string };
  line: string[];
  also: string[];
  played: string;
  playedSan: string;
  punish: string[];
  /** Their reply stands out enough to ask for it. */
  clear: boolean;
  chance: [number, number];
  themes: Theme[];
  opp: number;
  speed: string;
  date: string;
  url: string;
};

/** [id, position before the opponent's move, moves, rating, Lichess themes, lesson] */
export type LichessRow = [string, string, string, number, string, Theme];

const seatOf = (fen: string) => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

export function fromLichess([id, fen, moves, rating, tags, lesson]: LichessRow): Puzzle {
  const c = new Chess(fen);
  const [first, ...rest] = moves.split(' ').map((u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }));
  const m = c.move(first);
  const start = c.fen();
  return {
    id, rating, fen: start, seat: seatOf(start), also: [], played: '', tags: tags.split(' '), pattern: lesson,
    prev: { fen, move: m.from + m.to, san: m.san },
    line: rest.map((r) => c.move(r).san),
  };
}

export const fromMine = (m: Mine): Puzzle => ({
  id: m.id, fen: m.fen, prev: m.prev, line: m.line, also: m.also, played: m.played, seat: seatOf(m.fen), tags: [], pattern: m.themes[0], mine: m,
});

/** My mistake is on the board and it's their move: how do they punish it? */
export function replyTo(m: Mine): Puzzle {
  const c = new Chess(m.fen);
  c.move(m.playedSan);
  return {
    id: `${m.id}:r`, fen: c.fen(), prev: { fen: m.fen, move: m.played, san: m.playedSan },
    line: m.punish.slice(0, 1), also: [], played: '', seat: seatOf(m.fen), tags: [], mine: m, reply: true,
  };
}

/* ── progress ── */
export const SIZE = 8;
export const WEEK_GOAL = 4;
export const START_LEVEL = 1300;
/** Mates start easier, and keep a level of their own. */
export const MATE_LEVEL = 1000;
const LEVELS = [900, 1900];
/** Days until a missed puzzle comes back, each time it's solved clean. After the last, it's learned. */
export const GAPS = [1, 3, 7];

export type Result = { id: string; clean: boolean; secs: number };
export type Session = { lesson: Theme; ids: string[]; results: Result[]; taught: boolean };
export type State = {
  level: number;
  /** Lessons finished, which also picks the next one. */
  done: number;
  /** Days with a finished session, oldest first. */
  days: string[];
  seen: string[];
  /** Missed puzzles waiting to come back. */
  box: Record<string, { step: number; due: string }>;
  now: Session | null;
};

export const fresh = (level = START_LEVEL): State => ({ level, done: 0, days: [], seen: [], box: {}, now: null });

/** Read a save. Anything that doesn't look right falls back to a clean start. */
export function parse(raw: string | null, known: (id: string) => boolean, level = START_LEVEL): State {
  const s = fresh(level);
  try {
    const o = JSON.parse(raw ?? '');
    const strings = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
    if (Number.isFinite(o.level)) s.level = Math.min(LEVELS[1], Math.max(LEVELS[0], o.level));
    if (Number.isInteger(o.done) && o.done > 0) s.done = o.done;
    s.days = strings(o.days);
    s.seen = strings(o.seen);
    for (const [id, b] of Object.entries((o.box ?? {}) as State['box'])) {
      if (known(id) && Number.isInteger(b?.step) && typeof b.due === 'string') s.box[id] = { step: b.step, due: b.due };
    }
    const n = o.now;
    if (n && strings(n.ids).length && n.ids.every(known) && Array.isArray(n.results) && n.results.length < n.ids.length) s.now = n;
  } catch {
    /* nothing saved, or not ours */
  }
  return s;
}

export const dueIds = (s: State, today: string) =>
  Object.keys(s.box).filter((id) => s.box[id].due <= today).sort((a, b) => s.box[a].due.localeCompare(s.box[b].due));

/** My puzzles are named game-ply; Lichess ids have no dash. */
const gameOf = (id: string) => id.split('-')[0];

/**
 * Up to 3 misses that are due, up to 4 from my own games, then Lichess puzzles from a little under my
 * level to a little over it. New puzzles come first; once a pile runs out, the ones seen longest ago return.
 */
export function pick(s: State, lesson: Theme, today: string, mine: { id: string; themes: Theme[] }[], rows: LichessRow[], skip: string[] = []): string[] {
  const out = dueIds(s, today).slice(0, 3);
  const dues = new Set(out.map(gameOf)).size;
  const free = (id: string) => !out.includes(id) && !skip.includes(id) && !s.box[id];
  const age = (id: string) => s.seen.lastIndexOf(id); // -1: never seen
  const own = mine.filter((m) => m.themes.includes(lesson) && free(m.id)).map((m) => m.id);
  // One per game, so a session isn't all the same bad night.
  const games = new Set(out.map(gameOf));
  for (const id of own.sort((a, b) => age(a) - age(b))) {
    if (out.length >= SIZE - 1 || games.size >= dues + 4) break;
    if (games.has(gameOf(id))) continue;
    // A pile too small to go around shouldn't come back every session.
    if (own.length < SIZE && age(id) >= 0) break;
    games.add(gameOf(id));
    out.push(id);
  }
  const need = SIZE - out.length;
  const pool = rows.filter((r) => r[5] === lesson && free(r[0]));
  const chosen: LichessRow[] = [];
  for (let i = 0; i < need; i++) {
    const target = s.level - 150 + (250 * i) / Math.max(1, need - 1);
    const cost = (r: LichessRow) => Math.abs(r[3] - target) + (age(r[0]) < 0 ? 0 : 5000 + age(r[0]));
    const best = pool.filter((r) => !chosen.includes(r)).sort((a, b) => cost(a) - cost(b))[0];
    if (best) chosen.push(best);
  }
  return [...out, ...chosen.map((r) => r[0])];
}

/** Which patterns have been practiced, in lesson order. */
export const practiced = (s: State, patternOfId: (id: string) => Theme | undefined): Pattern[] => {
  const seen = new Set(s.seen.map(patternOfId));
  return PATTERNS.filter((p) => seen.has(p));
};

/**
 * Mixed review: misses that are due, then one puzzle at a time from each pattern practiced so far, in a
 * shuffled order so the order gives nothing away. With fewer than 3 practiced it uses them all.
 */
export function pickMix(s: State, today: string, mine: { id: string; themes: Theme[] }[], rows: LichessRow[], random: () => number = Math.random): string[] {
  const of = new Map<string, Theme>([...mine.map((m) => [m.id, m.themes[0]] as const), ...rows.map((r) => [r[0], r[5]] as const)]);
  const known = practiced(s, (id) => of.get(id));
  const shuffle = <T,>(a: T[]) => a.map((x) => [random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const out = dueIds(s, today).slice(0, 3);
  const piles = shuffle([...(known.length < 3 ? PATTERNS : known)]).map((p) => {
    const ids = pick({ ...s, box: {} }, p, today, mine, rows, [...out, ...Object.keys(s.box)]);
    return shuffle(ids);
  });
  for (let i = 0; out.length < SIZE && piles.some((p) => p.length > i); i++) {
    for (const pile of piles) if (pile[i] && out.length < SIZE) out.push(pile[i]);
  }
  return shuffle(out);
}

/** One puzzle finished. Clean means no wrong move, no hint and no peeking. */
export function record(s: State, r: Result, today: string, rating?: number): State {
  if (!s.now) return s;
  const box = { ...s.box };
  const was = box[r.id];
  if (!r.clean) box[r.id] = { step: 0, due: addDays(today, GAPS[0]) };
  else if (was) {
    if (was.step + 1 < GAPS.length) box[r.id] = { step: was.step + 1, due: addDays(today, GAPS[was.step + 1]) };
    else delete box[r.id];
  }
  // Lichess puzzles move the level: more for beating a hard one, less for missing one.
  const expect = rating ? 1 / (1 + 10 ** ((rating - s.level) / 400)) : 0;
  const level = rating ? Math.min(LEVELS[1], Math.max(LEVELS[0], Math.round(s.level + 40 * ((r.clean ? 1 : 0) - expect)))) : s.level;
  return { ...s, box, level, seen: [...s.seen.filter((x) => x !== r.id), r.id], now: { ...s.now, results: [...s.now.results, r] } };
}

export const finish = (s: State, today: string): State => ({
  ...s, now: null, done: s.done + 1, days: s.days.includes(today) ? s.days : [...s.days, today],
});

/** Days trained this week, Monday to Sunday. */
export function thisWeek(days: string[], today: string): number {
  const monday = addDays(today, -((keyToDate(today).getDay() + 6) % 7));
  return days.filter((d) => d >= monday && d <= today).length;
}

/* ── what to say afterward ── */
const TIPS: [string, string][] = [
  ['fork', 'Fork: one piece attacks two things at once.'],
  ['pin', "Pin: a piece can't move without exposing something bigger behind it."],
  ['skewer', 'Skewer: the big piece has to move, and the one behind it falls.'],
  ['discoveredAttack', 'Discovered attack: move one piece and the one behind it does the damage.'],
  ['capturingDefender', 'Take the defender first, and what it was guarding falls.'],
  ['deflection', 'Deflection: drag a defender away from its job.'],
  ['hangingPiece', 'A piece was loose. Look for undefended pieces every move.'],
  ['trappedPiece', 'Trapped piece: attack something with nowhere to go.'],
  ['intermezzo', "In-between move: you don't always have to take back right away."],
  ['defensiveMove', 'A defending move. First see what they threaten, then stop it.'],
  ['backRankMate', 'Back rank: the king had no way out.'],
  ['mate', 'Checkmate. Look at every check, even the ones that seem silly.'],
  ['exposedKing', 'With no pawns around it, the king is easy to chase.'],
  ['kingsideAttack', 'Attack on the king. Every check and capture there is worth a look.'],
];
export const tipFor = (tags: string[]) => TIPS.find(([t]) => tags.includes(t))?.[1] ?? 'Checks, captures and threats, in that order.';

/** What the picker chooses from. "What can they do?" uses their side of the board when the reply is clear. */
export const refs = (mine: Mine[]): { id: string; themes: Theme[] }[] =>
  mine.flatMap((m) =>
    m.clear && m.themes.includes('reply')
      ? [{ id: `${m.id}:r`, themes: ['reply' as Theme] }, { id: m.id, themes: m.themes.filter((t) => t !== 'reply') }]
      : [{ id: m.id, themes: m.themes }],
  );

export function bank(mine: Mine[], rows: LichessRow[]) {
  const own = new Map(mine.map((m) => [m.id, m]));
  const lichess = new Map(rows.map((r) => [r[0], r]));
  const get = (id: string): Puzzle | null => {
    const m = own.get(id.replace(/:r$/, ''));
    if (m) return id.endsWith(':r') ? replyTo(m) : fromMine(m);
    const r = lichess.get(id);
    return r ? fromLichess(r) : null;
  };
  return { get, mine, refs: refs(mine), rows };
}
