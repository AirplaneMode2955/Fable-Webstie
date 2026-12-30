/**
 * Blunder of the Day: pure game logic. No React, no DOM, no storage.
 * Puzzles are real positions from my Chess.com games, built offline by
 * scripts/blunders (Stockfish picks them; nothing here runs an engine).
 */
import { Chess, type Move } from 'chess.js';
import { keyToDate, prettyDate } from '../tableTalk/game';

export type BlunderPuzzle = {
  id: string;
  fen: string;
  /** The opponent's move that led here, and the position before it. */
  prev: { fen: string; move: string; san: string };
  /** First moves about as good as the answer, as from+to ("e1e8"). Playing one doesn't cost a try. */
  also: string[];
  /** The solution in SAN: the visitor's move, the reply, the visitor's move... It ends on the visitor's. */
  line: string[];
  mateIn: number | null;
  played: string;
  playedSan: string;
  /** How my move could be punished, in SAN. */
  punish: string[];
  /** My winning chances (0-100) with the best move, and after the move I played. */
  chance: [number, number];
  result: 'won' | 'drew' | 'lost';
  /** Full moves the game lasted after the blunder. */
  movesLeft: number;
  /** [mine, opponent's] */
  ratings: [number, number];
  speed: string;
  date: string;
  url: string;
};

/** Tries per round. A visitor can take as many extra rounds as they like. */
export const MAX_TRIES = 3;
/** Day 0. Changing this reshuffles which puzzle lands on which day. */
export const LAUNCH = '2026-12-22';

/** Same puzzle for everyone on a given date; walks the list in order and wraps. */
export function dailyIndex(dateKey: string, count: number): number {
  const days = Math.round((keyToDate(dateKey).getTime() - keyToDate(LAUNCH).getTime()) / 86_400_000);
  return ((days % count) + count) % count;
}

export const sideToMove = (fen: string): 'w' | 'b' => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

/** Play from→to (pawns promote to a queen). Null when it isn't legal. */
export function tryMove(fen: string, from: string, to: string): { move: Move; fen: string; mate: boolean } | null {
  const c = new Chess(fen);
  try {
    const move = c.move({ from, to, promotion: 'q' });
    return { move, fen: c.fen(), mate: c.isCheckmate() };
  } catch {
    return null;
  }
}

export function legalTargets(fen: string, from: string): string[] {
  return [...new Set(new Chess(fen).moves({ verbose: true }).filter((m) => m.from === from).map((m) => m.to))];
}

export type Step = { fen: string; san: string; from: string; to: string };

/** The position after each move of a line, for stepping through it. */
export function steps(fen: string, sans: string[]): Step[] {
  const c = new Chess(fen);
  return sans.map((san) => {
    const m = c.move(san);
    return { fen: c.fen(), san: m.san, from: m.from, to: m.to };
  });
}

/** How many moves the visitor has to find. */
export const movesToFind = (p: Pick<BlunderPuzzle, 'line'>) => (p.line.length + 1) / 2;

/** The position on the visitor's move number `at`, the opponent's move that led to it, and the answer. */
export function turnAt(p: Pick<BlunderPuzzle, 'fen' | 'line' | 'prev'>, at: number) {
  const all = steps(p.fen, p.line);
  const before = at === 0 ? p.prev.fen : all[2 * at - 2].fen;
  return { before, reply: at === 0 ? steps(p.prev.fen, [p.prev.san])[0] : all[2 * at - 1], answer: all[2 * at] };
}

/**
 * right: the solution's move, or any checkmate. also: about as good, but not the line we follow.
 * mine: the blunder itself.
 */
export type Verdict = 'right' | 'also' | 'mine' | 'wrong';

/** Judge the visitor's move number `at` (0 is the first), where `answer` is the move we're after. */
export function judge(p: Pick<BlunderPuzzle, 'also' | 'played'>, at: number, answer: Step, from: string, to: string, mate = false): Verdict {
  const uci = from + to;
  if (mate || uci === answer.from + answer.to) return 'right';
  if (at > 0) return 'wrong';
  if (p.also.some((m) => m.slice(0, 4) === uci)) return 'also';
  return p.played.slice(0, 4) === uci ? 'mine' : 'wrong';
}

/** Squares a piece passes through, start and end included. Knights turn a corner, long side first. */
export function pathOf(from: string, to: string, shortFirst = false): string[] {
  const dx = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
  const dy = Math.abs(from.charCodeAt(1) - to.charCodeAt(1));
  if (dx * dy !== 2) return [from, to];
  return [from, (dx > dy) !== shortFirst ? to[0] + from[1] : from[0] + to[1], to];
}

/** A piece on the board that keeps its id as it moves, so it can glide instead of being redrawn. */
export type Piece = { id: string; sq: string; type: string; color: 'w' | 'b'; gone?: boolean };

/**
 * Carry the pieces over to a new position: same square first, then the nearest twin that left its
 * square, then a pawn that promoted (or the reverse). Captured pieces stay one more turn as `gone`,
 * so they can fade out. Works for any jump, forward or back.
 */
export function movePieces(old: Piece[], fen: string, stamp: number): Piece[] {
  const now = new Chess(fen).board().flat().filter((p) => p !== null);
  const pool = old.filter((p) => !p.gone);
  const next: Piece[] = [];
  const take = (sq: string, color: 'w' | 'b', type: string, ok: (p: Piece) => boolean) => {
    const dist = (p: Piece) => Math.hypot(p.sq.charCodeAt(0) - sq.charCodeAt(0), p.sq.charCodeAt(1) - sq.charCodeAt(1));
    const hit = pool.filter((p) => p.color === color && ok(p)).sort((a, b) => dist(a) - dist(b))[0];
    if (!hit) return false;
    pool.splice(pool.indexOf(hit), 1);
    next.push({ id: hit.id, sq, color, type });
    return true;
  };
  const moved = now.filter((p) => !take(p.square, p.color, p.type, (o) => o.sq === p.square && o.type === p.type));
  const fresh = moved.filter((p) => !take(p.square, p.color, p.type, (o) => o.type === p.type));
  for (const p of fresh) {
    const swap = p.type === 'q' ? 'p' : p.type === 'p' ? 'q' : '';
    if (!take(p.square, p.color, p.type, (o) => o.type === swap)) {
      next.push({ id: `${p.square}-${stamp}`, sq: p.square, color: p.color, type: p.type });
    }
  }
  // A steady order keeps React from shuffling the elements, which would cut animations short.
  return [...next, ...pool.map((p) => ({ ...p, gone: true }))].sort((a, b) => (a.id < b.id ? -1 : 1));
}

const START: Record<string, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const VALUE: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };

/** What `color` has taken, biggest first, and how many points of material they're ahead. */
export function captures(fen: string, color: 'w' | 'b'): { taken: string[]; ahead: number } {
  const board = new Chess(fen).board().flat();
  const count = (c: 'w' | 'b', t: string) => board.filter((p) => p?.color === c && p.type === t).length;
  const them = color === 'w' ? 'b' : 'w';
  const types = Object.keys(START);
  return {
    taken: types.flatMap((t) => Array<string>(Math.max(0, START[t] - count(them, t))).fill(t)),
    ahead: types.reduce((n, t) => n + VALUE[t] * (count(color, t) - count(them, t)), 0),
  };
}

/** ["24. Re8+", "Kh7", "25. Qg4"], numbered from the position's own move count. */
export function numbered(fen: string, sans: string[]): string[] {
  let n = Number(fen.split(' ')[5]) || 1;
  let white = sideToMove(fen) === 'w';
  return sans.map((s, i) => {
    const prefix = white ? `${n}. ` : i === 0 ? `${n}... ` : '';
    if (!white) n++;
    white = !white;
    return prefix + s;
  });
}

/** What today's attempt looks like. Saved, so a refresh doesn't hand back tries. */
export type Attempt = {
  id: string;
  /** Every move that counted, in order: o found it, x missed. */
  marks: string;
  /** Extra rounds of MAX_TRIES the visitor asked for. */
  extra: number;
  /** The last move (0 is the first) they took a hint on. */
  hint: number | null;
  done: 'solved' | 'missed' | null;
};

export const newAttempt = (id: string): Attempt => ({ id, marks: '', extra: 0, hint: null, done: null });

const count = (a: Attempt, mark: string) => a.marks.split(mark).length - 1;
export const misses = (a: Attempt) => count(a, 'x');
/** Moves found so far, which is also the number of the move they're on. */
export const found = (a: Attempt) => count(a, 'o');
/** The tries are shared by all the moves of a puzzle. */
export const triesLeft = (a: Attempt) => Math.max(0, MAX_TRIES * (1 + a.extra) - misses(a));
/** Out of tries, and still to choose between more tries and the answer. */
export const isOut = (a: Attempt) => !a.done && triesLeft(a) === 0;
export const moreTries = (a: Attempt): Attempt => (isOut(a) ? { ...a, extra: a.extra + 1 } : a);

/** Read a saved attempt. `total` is how many moves the puzzle has. */
export function parseAttempt(raw: string | null, id: string, total: number): Attempt {
  try {
    const a = JSON.parse(raw ?? '');
    if (a.id === id) {
      const done = a.done === 'solved' || a.done === 'missed' ? a.done : null;
      const extra = Number.isInteger(a.extra) && a.extra > 0 ? a.extra : 0;
      // Saves from when puzzles were one move long kept a list of wrong moves instead.
      const marks = typeof a.marks === 'string' && /^[xo]*$/.test(a.marks)
        ? a.marks
        : 'x'.repeat(Array.isArray(a.wrong) ? a.wrong.length : 0) + (done === 'solved' ? 'o' : '');
      const saved: Attempt = { id, marks, extra, hint: Number.isInteger(a.hint) ? a.hint : a.hint === true ? 0 : null, done };
      if (done || found(saved) < total) return saved;
    }
  } catch {
    /* nothing saved, or not ours */
  }
  return newAttempt(id);
}

/** `last` is true when this move finishes the puzzle. */
export function applyVerdict(a: Attempt, v: Verdict, last: boolean): Attempt {
  if (a.done || isOut(a) || v === 'also') return a;
  if (v !== 'right') return { ...a, marks: a.marks + 'x' };
  return { ...a, marks: a.marks + 'o', done: last ? 'solved' : null };
}

export const SITE = 'https://jettiverson.com/play/blunder-of-the-day';

export const missText = (n: number) => (n === 0 ? 'no misses' : n === 1 ? '1 miss' : `${n} misses`);

export function shareText(dateKey: string, a: Attempt): string {
  const grid = [...a.marks].slice(0, 12).map((m) => (m === 'o' ? '🟩' : '🟥')).join('');
  const n = found(a);
  const head =
    a.done === 'solved'
      ? `solved in ${n} ${n === 1 ? 'move' : 'moves'}, ${missText(misses(a))}${a.hint !== null ? ', with a hint' : ''}`
      : 'also blundered it';
  return `Blunder of the Day · ${prettyDate(dateKey)}: ${head}\n${grid || '🏳️'}\nCan you play it better than Jett? ${SITE}`;
}
