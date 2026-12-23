/**
 * Brilliant Moves: pure game logic. No React, no DOM, no storage.
 * Puzzles are sacrifices I played in my own Chess.com games, found offline by
 * scripts/blunders/brilliant.mjs. The board rules are shared with Blunder of the Day.
 */
import { found, misses, missText, movesToFind, newAttempt, parseAttempt, type Attempt, type BlunderPuzzle, type Step, type Verdict } from '../blunder/game';

export type BrilliantPuzzle = Pick<
  BlunderPuzzle,
  'id' | 'fen' | 'prev' | 'also' | 'line' | 'mateIn' | 'result' | 'movesLeft' | 'ratings' | 'speed' | 'date' | 'url'
> & {
  /** What really happened, in SAN, starting with my move. */
  game: string[];
  /** My winning chances (0-100) with the brilliant move, and with the next best one. */
  chance: [number, number];
  /** The idea behind the move. `answer` is an index into `options`. */
  why: { options: string[]; answer: number; because: string };
};

/** An attempt, plus the idea they picked (an index into the options), once they have. */
export type Try = Attempt & { why: number | null };

export const newTry = (id: string): Try => ({ ...newAttempt(id), why: null });

/** They found the brilliant move (or gave up on it later) and still owe an answer to "why?". */
export const owesWhy = (t: Try) => !t.done && found(t) > 0 && t.why === null;

/** Right move, or any checkmate. Later moves have only one answer. */
export function judge(p: BrilliantPuzzle, at: number, answer: Step, from: string, to: string, mate = false): Verdict {
  if (mate || from + to === answer.from + answer.to) return 'right';
  return at === 0 && p.also.some((m) => m.slice(0, 4) === from + to) ? 'also' : 'wrong';
}

/** Read everything saved, keeping only puzzles that still exist. */
export function parseTries(raw: string | null, puzzles: BrilliantPuzzle[]): Record<string, Try> {
  let all: Record<string, Partial<Try>> = {};
  try {
    all = JSON.parse(raw ?? '{}') ?? {};
  } catch {
    /* not ours */
  }
  const out: Record<string, Try> = {};
  for (const p of puzzles) {
    const t = all[p.id];
    if (!t) continue;
    const { why } = t;
    const ok = Number.isInteger(why) && why! >= 0 && why! < p.why.options.length;
    out[p.id] = { ...parseAttempt(JSON.stringify(t), p.id, movesToFind(p)), why: ok ? why! : null };
  }
  return out;
}

/** gold: every move without a miss, and the right idea. done: solved. missed: saw the answer. */
export function medal(p: BrilliantPuzzle, t?: Try): 'gold' | 'done' | 'missed' | null {
  if (!t?.done) return null;
  if (t.done === 'missed') return 'missed';
  return misses(t) === 0 && t.hint === null && t.why === p.why.answer ? 'gold' : 'done';
}

export const SITE = 'https://jettiverson.com/play/brilliant-moves';

export function shareText(p: BrilliantPuzzle, number: number, t: Try): string {
  const grid = [...t.marks].slice(0, 12).map((m) => (m === 'o' ? '🟩' : '🟥')).join('');
  const why = t.why === null ? '' : t.why === p.why.answer ? '🧠' : '🤷';
  const head = t.done === 'solved' ? `found it, ${missText(misses(t))}${t.hint !== null ? ', with a hint' : ''}` : 'could not find it';
  return `Brilliant Moves #${number}: ${head}\n${grid || '🏳️'}${why}\nCan you find Jett's best sacrifices? ${SITE}`;
}
