/**
 * Brilliant Moves: pure game logic. No React, no DOM, no storage.
 * Puzzles are sacrifices I played in my own Chess.com games, found offline by
 * scripts/blunders/brilliant.mjs. The board rules are shared with Blunder of the Day.
 */
import { prettyDate } from '../tableTalk/game';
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

/** Read today's saved try. Anything else (another day, junk) starts fresh. */
export function parseTry(raw: string | null, id: string, p: BrilliantPuzzle): Try {
  const attempt = parseAttempt(raw, id, movesToFind(p));
  let why: unknown = null;
  try {
    const saved = JSON.parse(raw ?? '');
    if (saved.id === id) why = saved.why;
  } catch {
    /* nothing saved, or not ours */
  }
  const ok = Number.isInteger(why) && (why as number) >= 0 && (why as number) < p.why.options.length;
  return { ...attempt, why: ok ? (why as number) : null };
}

/** The line ends in checkmate, so the visitor plays it all the way out. */
export const endsInMate = (p: Pick<BrilliantPuzzle, 'line'>) => p.line[p.line.length - 1].endsWith('#');

export const SITE = 'https://jettiverson.com/play/brilliant-moves';

export function shareText(dateKey: string, p: BrilliantPuzzle, t: Try): string {
  const grid = [...t.marks].slice(0, 12).map((m) => (m === 'o' ? '🟩' : '🟥')).join('');
  const why = t.why === null ? '' : t.why === p.why.answer ? '🧠' : '🤷';
  const head = t.done === 'solved' ? `found it, ${missText(misses(t))}${t.hint !== null ? ', with a hint' : ''}` : 'could not find it';
  return `Brilliant Moves · ${prettyDate(dateKey)}: ${head}\n${grid || '🏳️'}${why}\nCan you find Jett's best sacrifices? ${SITE}`;
}
