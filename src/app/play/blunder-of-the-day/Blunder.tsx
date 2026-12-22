'use client';

import { useEffect, useRef, useState } from 'react';
import puzzleData from '@/lib/blunder/puzzles.json';
import {
  MAX_TRIES,
  applyVerdict,
  dailyIndex,
  isOut,
  judge,
  misses,
  moreTries,
  moveCount,
  newAttempt,
  numbered,
  parseAttempt,
  shareText,
  sideToMove,
  slidesOf,
  steps,
  triesLeft,
  tryMove,
  turnAt,
  type Attempt,
  type BlunderPuzzle,
} from '@/lib/blunder/game';
import { dayKey, emptyState, isConsecutive, parseState, prettyDate, recordDaily, type GameState } from '@/lib/tableTalk/game';
import Board, { pieceSrc, type Arrow } from './Board';

const puzzles = puzzleData as unknown as BlunderPuzzle[];
const STREAK_KEY = 'blunder:v1';
const ATTEMPT_KEY = 'blunder:attempt';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the game still works, it just forgets */
  }
}

const btn = 'rounded-lg bg-white/[0.07] px-5 py-3 text-sm font-semibold text-on-surface transition-colors hover:bg-white/[0.13] disabled:opacity-40 disabled:hover:bg-white/[0.07]';
const btnMain = 'rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed';
const btnQuiet = 'px-2 py-3 text-sm text-on-surface-variant underline-offset-4 transition-colors hover:text-primary hover:underline disabled:opacity-40';

const COLOR = { w: 'White', b: 'Black' } as const;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the board shows right now. */
type View = {
  fen: string;
  last?: [string, string];
  slides?: [string, string][];
  flash?: { squares: string[]; tone: 'good' | 'bad' };
};
type Line = 'best' | 'played';

export default function Blunder() {
  const [today, setToday] = useState<string | null>(null);
  const [streak, setStreak] = useState<GameState>(emptyState());
  const [index, setIndex] = useState(0);
  const [practice, setPractice] = useState(false);
  const [attempt, setAttempt] = useState<Attempt>(newAttempt(''));
  const [view, setView] = useState<View>({ fen: puzzles[0].fen });
  const [moveNo, setMoveNo] = useState(0);
  /** theirs: the opponent is moving. mine: the visitor's turn. busy: judging a move. */
  const [phase, setPhase] = useState<'theirs' | 'mine' | 'busy'>('theirs');
  const [note, setNote] = useState<{ head: string; body: string } | null>(null);
  /** After the puzzle: which line is on the board, and how many moves in. */
  const [review, setReview] = useState<{ line: Line; at: number }>({ line: 'best', at: 0 });
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function later(fn: () => void, ms: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  }
  function show(v: View) {
    setView(v);
    setMoveNo((n) => n + 1);
  }

  /** Play the opponent's move that led to this turn, then hand it over. */
  function intro(p: BlunderPuzzle, at: number, wait: number) {
    const turn = turnAt(p, at);
    const [step] = steps(turn.lead.fen, [turn.lead.san]);
    const after: View = { fen: turn.fen, last: [step.from, step.to] };
    setNote(null);
    if (calm()) {
      show(after);
      setPhase('mine');
      return;
    }
    show({ fen: turn.lead.fen });
    setPhase('theirs');
    later(() => {
      show({ ...after, slides: step.slides });
      later(() => setPhase('mine'), 450);
    }, wait);
  }

  // The day comes from the visitor's clock, so pick the puzzle after mount.
  useEffect(() => {
    const day = dayKey();
    const i = dailyIndex(day, puzzles.length);
    const saved = parseAttempt(read(ATTEMPT_KEY), `${day}:${puzzles[i].id}`, moveCount(puzzles[i]));
    setToday(day);
    setIndex(i);
    setStreak(parseState(read(STREAK_KEY)));
    setAttempt(saved);
    if (saved.done) show({ fen: puzzles[i].fen });
    // On a first visit the site's loading screen covers the board for about two seconds.
    else intro(puzzles[i], saved.step, Math.max(1000, 2700 - performance.now()));
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!today) return <div className="aspect-square max-w-[560px] animate-pulse rounded-xl bg-surface-container-low" />;

  const p = puzzles[index];
  const moves = moveCount(p);
  const turn = turnAt(p, attempt.step);
  const side = sideToMove(p.fen);
  const me = COLOR[side];
  const them = COLOR[side === 'w' ? 'b' : 'w'];
  const left = triesLeft(attempt);
  const out = isOut(attempt) && phase === 'mine';
  const solved = attempt.done === 'solved';
  const lines: Record<Line, string[]> = { best: p.line, played: [p.playedSan, ...p.punish] };

  function save(next: Attempt) {
    setAttempt(next);
    if (practice) return;
    write(ATTEMPT_KEY, next);
    // Running out counts as today played, even if they never come back for more tries.
    if (next.done || isOut(next)) {
      const s = recordDaily(streak, today!, next.done === 'solved' ? Math.max(0, MAX_TRIES - next.wrong.length) : 0);
      setStreak(s);
      write(STREAK_KEY, s);
    }
  }

  /** Put the board `at` moves into a line. 0 is the puzzle position. */
  function goTo(line: Line, at: number, slide = true) {
    window.clearTimeout(timer.current);
    const all = steps(p.fen, lines[line]);
    const s = all[at - 1];
    setReview({ line, at });
    show(s ? { fen: s.fen, last: [s.from, s.to], slides: slide ? s.slides : [] } : { fen: p.fen });
  }
  function playLine(line: Line, at = 1) {
    if (calm()) return goTo(line, at, false);
    goTo(line, at);
    if (at < lines[line].length) later(() => playLine(line, at + 1), 1000);
  }

  function onMove(from: string, to: string, dragged: boolean) {
    const r = tryMove(turn.fen, from, to);
    if (!r || attempt.done || phase !== 'mine' || left === 0) return;
    const v = judge(p, attempt.step, from, to, r.mate);
    const right = v === 'right';
    const next = applyVerdict(attempt, v, from + to, r.mate ? attempt.step + 1 : moves);
    const main = from + to === turn.best[0].slice(0, 4);
    const san = r.move.san;
    setPhase('busy');
    show({ fen: r.fen, slides: dragged ? [] : slidesOf(r.move), flash: { squares: [from, to], tone: right ? 'good' : 'bad' } });
    setNote(
      right
        ? {
            head: `${san} is right`,
            body: next.done ? 'That is the whole line.' : main ? 'Keep going.' : `So is ${turn.san}. We'll follow that one.`,
          }
        : v === 'mine'
          ? { head: `${san} is what I played`, body: 'It did not go well. Try again.' }
          : { head: `Not ${san}`, body: 'Something better is there. Try again.' },
    );
    later(() => {
      save(next);
      if (!right) {
        setPhase('mine');
        return show({ fen: turn.fen, slides: slidesOf(r.move).map(([a, b]) => [b, a]) });
      }
      // Their reply, and it's the visitor's turn again.
      if (!next.done) return intro(p, next.step, main ? 0 : 700);
      setPhase('mine');
      // An equally good move may not start the stored line; leave the board on what they played.
      const at = next.step * 2 + 1;
      if (main && p.line.length > at) playLine('best', at + 1);
      else setReview({ line: 'best', at });
    }, right && !main && !next.done ? 1600 : 1000);
  }

  function reveal() {
    save({ ...attempt, done: 'missed' });
    goTo('best', 0);
    if (!calm()) later(() => playLine('best'), 1400);
  }

  function another() {
    let i = index;
    while (i === index && puzzles.length > 1) i = Math.floor(Math.random() * puzzles.length);
    setPractice(true);
    setIndex(i);
    setAttempt(newAttempt(puzzles[i].id));
    setReview({ line: 'best', at: 0 });
    intro(puzzles[i], 0, 900);
  }

  async function share() {
    const text = shareText(today!, attempt, moves);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your result', text);
    }
  }

  const arrows: Arrow[] = attempt.done && review.at === 0
    ? [{ move: p.played, tone: 'bad' }, { move: p.best[0], tone: 'good' }]
    : [];
  // A streak only counts if the last solve was today or yesterday.
  const last = streak.lastCompletedDate;
  const liveStreak = last && (last === today || isConsecutive(last, today)) ? streak.streak : 0;

  const status = attempt.done
    ? solved
      ? { head: 'Solved', body: `${moves > 1 ? `${moves} moves, ` : ''}${misses(attempt.wrong.length)}. Better than I did.`.replace(/^./, (c) => c.toUpperCase()) }
      : { head: `It was ${p.bestSan}`, body: 'It got both of us.' }
    : out
      ? { head: 'Out of tries', body: 'Keep going, or see the answer?' }
      : phase === 'theirs'
        ? { head: attempt.step ? 'Good move' : `You're ${me}`, body: `${them} is ${attempt.step ? 'replying' : 'moving'}...` }
        : note ?? {
            head: 'Your turn',
            body: `${them} played ${turn.lead.san}. ${p.mateIn ? 'Find the checkmate.' : attempt.step ? 'What now?' : 'Find the best move.'}`,
          };

  const lineRow = (line: Line, label: string, chance: string, tone: string) => (
    <button
      type="button"
      aria-pressed={review.line === line}
      onClick={() => playLine(line)}
      className={`flex w-full items-center gap-4 rounded-lg px-4 py-3 text-left transition-colors hover:bg-white/[0.1] ${review.line === line ? 'bg-white/[0.07]' : ''}`}
    >
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tone }} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-on-surface-variant">{label}</span>
        <span className="block text-lg font-semibold">{lines[line][0]}</span>
      </span>
      <span className="text-sm text-on-surface-variant">{chance}</span>
    </button>
  );
  const total = lines[review.line].length;

  return (
    <div className="grid grid-cols-[minmax(0,560px)] justify-center gap-x-12 gap-y-3 lg:grid-cols-[min(560px,calc(100dvh-13rem))_minmax(0,360px)] lg:justify-start lg:grid-rows-[auto_1fr] lg:gap-y-8">
      <div className="flex min-h-14 items-center gap-3 lg:col-start-2 lg:gap-4 lg:pt-2" role="status">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pieceSrc(side, 'k')} alt={`You are ${me}`} className="h-12 w-12 shrink-0 rounded-lg lg:h-14 lg:w-14 bg-[#739a78] p-1" />
        <div>
          <h2 className="text-xl font-semibold leading-tight text-on-surface lg:text-2xl">{status.head}</h2>
          <p className="mt-0.5 text-[15px] text-on-surface-variant lg:text-base">{status.body}</p>
        </div>
      </div>

      <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <Board
          key={p.id}
          fen={view.fen}
          flipped={side === 'b'}
          disabled={!!attempt.done || phase !== 'mine' || out}
          hint={attempt.hint && !attempt.done && phase === 'mine' && !out ? turn.best[0].slice(0, 2) : undefined}
          flash={view.flash}
          arrows={arrows}
          last={view.last}
          slides={view.slides}
          slideKey={moveNo}
          onMove={onMove}
        />
      </div>

      <div className="lg:col-start-2">
        {attempt.done ? (
          <>
            <div className="space-y-1">
              {lineRow('best', moves > 1 ? 'Best line' : 'Best move', p.mateIn ? `Mate in ${p.mateIn}` : `${p.chance[0]}% to win`, '#5cc07a')}
              {lineRow('played', 'What I played', `${p.chance[1]}% to win`, '#e2725b')}
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" className={btn} aria-label="Back one move" disabled={review.at === 0} onClick={() => goTo(review.line, review.at - 1, false)}><span className="text-lg leading-none">&#8592;</span></button>
              <button type="button" className={btn} aria-label="Forward one move" disabled={review.at >= total} onClick={() => goTo(review.line, review.at + 1)}><span className="text-lg leading-none">&#8594;</span></button>
              <p className="min-w-0 pl-2 text-sm leading-snug text-on-surface-variant">{numbered(p.fen, lines[review.line])}</p>
            </div>
            <p className="mt-5 text-sm text-on-surface-variant">
              {p.result === 'won' ? 'Somehow I still won' : p.result === 'drew' ? 'It ended in a draw' : 'I lost'}{' '}
              {p.movesLeft <= 1 ? 'almost immediately' : `${p.movesLeft} moves later`}.{' '}
              <a className="text-primary underline-offset-4 hover:underline" href={p.url} target="_blank" rel="noopener noreferrer">See the full game</a>
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={btnMain} onClick={another}>Another blunder</button>
              {!practice && <button type="button" className={btn} onClick={share}>{copied ? 'Copied' : 'Share result'}</button>}
            </div>
          </>
        ) : out ? (
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btnMain} onClick={() => { setNote(null); save(moreTries(attempt)); }}>{MAX_TRIES} more tries</button>
            <button type="button" className={btn} onClick={reveal}>Show the answer</button>
          </div>
        ) : (
          <>
            <p className="flex items-center gap-3 text-sm text-on-surface-variant">
              <span aria-hidden className="flex gap-1.5">
                {Array.from({ length: MAX_TRIES }, (_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < left ? 'bg-primary' : 'bg-white/15'}`} />
                ))}
              </span>
              {left} {left === 1 ? 'try' : 'tries'} left
              {moves > 1 && <span className="ml-auto font-semibold text-on-surface">Move {attempt.step + 1} of {moves}</span>}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={btn} disabled={attempt.hint || phase !== 'mine'} onClick={() => save({ ...attempt, hint: true, hinted: true })}>
                {attempt.hint ? 'Move the ringed piece' : 'Hint'}
              </button>
              <button type="button" className={btn} disabled={phase !== 'mine'} onClick={() => intro(p, attempt.step, 700)}>Replay last move</button>
              <button type="button" className={btnQuiet} disabled={phase !== 'mine'} onClick={reveal}>Give up</button>
            </div>
          </>
        )}

        <p className="mt-6 text-sm text-outline">
          {practice ? `My game from ${prettyDate(p.date)}, ${p.date.slice(0, 4)}` : `Puzzle for ${prettyDate(today)}`}. I was rated {p.ratings[0]}, they were {p.ratings[1]}.
          {streak.maxStreak > 0 && ` Days in a row: ${liveStreak}. Best: ${streak.maxStreak}.`}
        </p>
      </div>
    </div>
  );
}
