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
  /** Every move that counts as right, best first, as from+to ("e1e8"). */
  best: string[];
  bestSan: string;
  /** Best play from here, in SAN, starting with bestSan. */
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

export type Step = { fen: string; san: string; from: string; to: string; slides: [string, string][] };

/** What moves on the board: the piece, plus the rook when castling. */
export function slidesOf(m: Move): [string, string][] {
  const own: [string, string] = [m.from, m.to];
  const rank = m.from[1];
  if (m.flags.includes('k')) return [own, [`h${rank}`, `f${rank}`]];
  if (m.flags.includes('q')) return [own, [`a${rank}`, `d${rank}`]];
  return [own];
}

/** The position after each move of a line, for stepping through it. */
export function steps(fen: string, sans: string[]): Step[] {
  const c = new Chess(fen);
  return sans.map((san) => {
    const m = c.move(san);
    return { fen: c.fen(), san: m.san, from: m.from, to: m.to, slides: slidesOf(m) };
  });
}

export type Verdict = 'right' | 'mine' | 'wrong';

/** Checkmate always counts, even if the engine listed a different mate. */
export function judge(p: BlunderPuzzle, from: string, to: string, mate = false): Verdict {
  const uci = from + to;
  if (mate || p.best.some((b) => b.slice(0, 4) === uci)) return 'right';
  return p.played.slice(0, 4) === uci ? 'mine' : 'wrong';
}

/** "12. Re8+ Kh7 13. Qg4", numbered from the position's own move count. */
export function numbered(fen: string, sans: string[]): string {
  let n = Number(fen.split(' ')[5]) || 1;
  let white = sideToMove(fen) === 'w';
  return sans
    .map((s, i) => {
      const prefix = white ? `${n}. ` : i === 0 ? `${n}... ` : '';
      if (!white) n++;
      white = !white;
      return prefix + s;
    })
    .join(' ');
}

/** What today's attempt looks like. Saved, so a refresh doesn't hand back tries. */
export type Attempt = {
  id: string;
  wrong: string[];
  /** Extra rounds of MAX_TRIES the visitor asked for. */
  extra: number;
  hint: boolean;
  done: 'solved' | 'missed' | null;
};

export const newAttempt = (id: string): Attempt => ({ id, wrong: [], extra: 0, hint: false, done: null });

export const triesLeft = (a: Attempt) => Math.max(0, MAX_TRIES * (1 + a.extra) - a.wrong.length);
/** Out of tries, and still to choose between more tries and the answer. */
export const isOut = (a: Attempt) => !a.done && triesLeft(a) === 0;
export const moreTries = (a: Attempt): Attempt => (isOut(a) ? { ...a, extra: a.extra + 1 } : a);

export function parseAttempt(raw: string | null, id: string): Attempt {
  try {
    const a = JSON.parse(raw ?? '') as Attempt;
    if (a.id === id && Array.isArray(a.wrong)) {
      const extra = Number.isInteger(a.extra) && a.extra > 0 ? a.extra : 0;
      return { id, wrong: a.wrong.map(String).slice(0, MAX_TRIES * (1 + extra)), extra, hint: !!a.hint, done: a.done ?? null };
    }
  } catch {
    /* nothing saved, or not ours */
  }
  return newAttempt(id);
}

export function applyVerdict(a: Attempt, v: Verdict, uci: string): Attempt {
  if (a.done || isOut(a)) return a;
  return v === 'right' ? { ...a, done: 'solved' } : { ...a, wrong: [...a.wrong, uci] };
}

export const SITE = 'https://jettiverson.com/play/blunder-of-the-day';

export function shareText(dateKey: string, a: Attempt): string {
  const grid = '🟥'.repeat(Math.min(a.wrong.length, 9)) + (a.done === 'solved' ? '🟩' : '');
  const head =
    a.done === 'solved'
      ? `solved in ${a.wrong.length + 1}${a.hint ? ' with a hint' : ''}`
      : 'also blundered it';
  return `Blunder of the Day · ${prettyDate(dateKey)}: ${head}\n${grid || '🏳️'}\nCan you play it better than Jett? ${SITE}`;
}
