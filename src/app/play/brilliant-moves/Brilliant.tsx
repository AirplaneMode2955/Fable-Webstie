'use client';

import { arcadeTrack } from '@/lib/arcadeTrack';
import { useEffect, useRef, useState } from 'react';
import puzzleData from '@/lib/brilliant/puzzles.json';
import {
  MAX_TRIES,
  applyVerdict,
  captures,
  dailyIndex,
  found,
  isOut,
  missText,
  misses,
  moreTries,
  movesToFind,
  numbered,
  sideToMove,
  steps,
  triesLeft,
  tryMove,
  turnAt,
} from '@/lib/blunder/game';
import { endsInMate, judge, newTry, owesWhy, parseTry, shareText, type BrilliantPuzzle, type Try } from '@/lib/brilliant/game';
import { dayKey, emptyState, isConsecutive, parseState, prettyDate, recordDaily, type GameState } from '@/lib/tableTalk/game';
import Board, { calm, type Flash } from '../blunder-of-the-day/Board';
import Piece from '../blunder-of-the-day/Piece';
import css from '../blunder-of-the-day/blunder.module.css';
import { knock } from '../blunder-of-the-day/sound';
import own from './brilliant.module.css';

const puzzles = puzzleData as unknown as BrilliantPuzzle[];
const TRY_KEY = 'brilliant:today';
const STREAK_KEY = 'brilliant:streak';
const SOUND_KEY = 'blunder:sound'; // one sound switch for both games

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

const COLOR = { w: 'White', b: 'Black' } as const;

type View = { fen: string; last?: [string, string]; flash?: Flash };
/** best: the winning line. game: what really happened. */
type Line = 'best' | 'game';

export default function Brilliant() {
  const [today, setToday] = useState<string | null>(null);
  const [streak, setStreak] = useState<GameState>(emptyState());
  const [index, setIndex] = useState(0);
  /** Playing extra puzzles after today's. These aren't saved. */
  const [practice, setPractice] = useState(false);
  const [attempt, setAttempt] = useState<Try>(newTry(''));
  const [view, setView] = useState<View>({ fen: puzzles[0].fen });
  /** theirs: the opponent is moving. mine: the visitor's turn. busy: judging a move. */
  const [phase, setPhase] = useState<'theirs' | 'mine' | 'busy'>('theirs');
  const [note, setNote] = useState<{ head: string; body: string } | null>(null);
  const [review, setReview] = useState<{ line: Line; at: number }>({ line: 'best', at: 0 });
  const [copied, setCopied] = useState(false);
  const [sound, setSound] = useState(true);
  const soundOn = useRef(true);
  const timer = useRef<number | undefined>(undefined);
  /** Puzzles played this visit, so extra ones don't repeat until they run out. */
  const played = useRef(new Set<number>());

  function later(fn: () => void, ms: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  }
  const play = (san: string) => { if (soundOn.current) knock(san); };

  /** Play the opponent's move, then hand over the turn. */
  function theirMove(p: BrilliantPuzzle, at: number, wait: number) {
    const { reply } = turnAt(p, at);
    setPhase('theirs');
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      play(reply.san);
      later(() => setPhase('mine'), calm() ? 0 : 280);
    }, calm() ? 0 : wait);
  }

  /** Put a puzzle on the board, picking up wherever it was left. */
  function open(i: number, t: Try, wait: number) {
    const p = puzzles[i];
    window.clearTimeout(timer.current);
    played.current.add(i);
    setIndex(i);
    setAttempt(t);
    setNote(null);
    setCopied(false);
    setReview({ line: 'best', at: 0 });
    if (t.done) {
      setView({ fen: p.fen });
      setPhase('mine');
    } else if (owesWhy(t)) {
      const { answer } = turnAt(p, 0);
      setView({ fen: answer.fen, flash: { from: answer.from, to: answer.to, tone: 'brilliant' } });
      setPhase('mine');
    } else {
      setView({ fen: turnAt(p, found(t)).before });
      theirMove(p, found(t), wait);
    }
  }

  // The day comes from the visitor's clock, so pick the puzzle after mount.
  useEffect(() => {
    const day = dayKey();
    const i = dailyIndex(day, puzzles.length);
    soundOn.current = read(SOUND_KEY) !== 'false';
    setSound(soundOn.current);
    setToday(day);
    setStreak(parseState(read(STREAK_KEY)));
    // On a first visit the site's loading screen covers the board for about two seconds.
    open(i, parseTry(read(TRY_KEY), `${day}:${puzzles[i].id}`, puzzles[i]), Math.max(700, 2700 - performance.now()));
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!today) return <div className="aspect-square max-w-[560px] animate-pulse rounded-xl bg-surface-container-low" />;

  const p = puzzles[index];
  const side = sideToMove(p.fen);
  const other = side === 'w' ? 'b' : 'w';
  const total = movesToFind(p);
  const at = found(attempt);
  const left = triesLeft(attempt);
  const asking = owesWhy(attempt);
  const out = isOut(attempt) && phase === 'mine';
  const solved = attempt.done === 'solved';
  const myTurn = !attempt.done && phase === 'mine' && !out && !asking;
  const lines: Record<Line, string[]> = { best: p.line, game: p.game };
  const gotWhy = attempt.why === p.why.answer;

  function save(next: Try) {
    setAttempt(next);
    if (practice) return;
    write(TRY_KEY, next);
    if ((next.done || isOut(next)) && !attempt.done && !isOut(attempt)) arcadeTrack('finish', 'brilliant-moves', { result: next.done === 'solved' ? 'win' : 'loss' });
    // Running out counts as today played, even if they never come back for more tries.
    if (next.done || isOut(next)) {
      const s = recordDaily(streak, today!, next.done === 'solved' ? Math.max(0, MAX_TRIES - misses(next)) : 0);
      setStreak(s);
      write(STREAK_KEY, s);
    }
  }

  /** Put the board `n` moves into a line. 0 is the puzzle position. */
  function goTo(line: Line, n: number) {
    window.clearTimeout(timer.current);
    const s = steps(p.fen, lines[line])[n - 1];
    setReview({ line, at: n });
    setView(s ? { fen: s.fen, last: [s.from, s.to], flash: n === 1 ? { from: s.from, to: s.to, tone: 'brilliant' } : undefined } : { fen: p.fen });
    if (s) play(s.san);
  }
  function playLine(line: Line, n = 1) {
    goTo(line, n);
    if (!calm() && n < lines[line].length) later(() => playLine(line, n + 1), 950);
  }

  function onMove(from: string, to: string) {
    const r = tryMove(view.fen, from, to);
    if (!r || !myTurn) return;
    const { reply, answer } = turnAt(p, at);
    const v = judge(p, at, answer, from, to, r.mate);
    const san = r.move.san;
    const right = v === 'right';
    // The first move is never the last step: the "why?" question comes after it.
    const next = { ...attempt, ...applyVerdict(attempt, v, at > 0 && (r.mate || at + 1 === total)) };
    play(san);
    setView({ fen: r.fen, flash: { from, to, tone: right ? (at === 0 ? 'brilliant' : 'good') : v === 'also' ? 'good' : 'bad' } });
    save(next);
    if (right) {
      setNote(null);
      if (next.done) setReview({ line: 'best', at: p.line.length });
      if (at === 0 || next.done) setPhase('mine');
      else theirMove(p, at + 1, 650);
      return;
    }
    setPhase('busy');
    const again = triesLeft(next) === 0 ? '' : ' Try again.';
    setNote(
      v === 'also'
        ? { head: `${san} is good too`, body: "But it isn't the brilliant one. Find the sacrifice. No try lost." }
        : { head: `Not ${san}`, body: at === 0 ? `Think about what you could give up.${again}` : `There's something stronger.${again}` },
    );
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      setPhase('mine');
    }, 800);
  }

  function pickWhy(i: number) {
    const last = total === 1;
    save({ ...attempt, why: i, done: last ? 'solved' : null });
    if (last) setReview({ line: 'best', at: 1 });
  }

  function reveal() {
    save({ ...attempt, done: 'missed' });
    setNote(null);
    goTo('best', 0);
    if (!calm()) later(() => playLine('best'), 900);
  }

  /** A random puzzle they haven't played this visit. */
  function another() {
    let left = puzzles.map((_, i) => i).filter((i) => !played.current.has(i));
    if (!left.length) {
      played.current.clear();
      left = puzzles.map((_, i) => i).filter((i) => i !== index);
    }
    const i = left[Math.floor(Math.random() * left.length)];
    setPractice(true);
    open(i, newTry(puzzles[i].id), 800);
  }

  function toggleSound() {
    soundOn.current = !sound;
    setSound(!sound);
    write(SOUND_KEY, !sound);
    play('');
  }

  async function share() {
    arcadeTrack('share', 'brilliant-moves');
    const text = shareText(today!, p, attempt);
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

  const theirSan = at === 0 ? p.prev.san : p.line[2 * at - 1];
  const togo = total - at;
  const mate = endsInMate(p);
  // A streak only counts if the last one was today or yesterday.
  const last = streak.lastCompletedDate;
  const liveStreak = last && (last === today || isConsecutive(last, today)) ? streak.streak : 0;
  const status = attempt.done
    ? solved
      ? { head: `${p.line[0]}!!`, body: `You found it with ${missText(misses(attempt))}${attempt.hint !== null ? ' and a hint' : ''}.` }
      : { head: `It was ${p.line[0]}!!`, body: 'Watch how it works.' }
    : asking
      ? { head: `${p.line[0]}!!`, body: "That's the move I played. Why does it work?" }
      : out
        ? { head: 'Out of tries', body: 'Keep going, or see the answer?' }
        : note ?? (at === 0
            ? phase === 'theirs'
              ? { head: `You're ${COLOR[side]}`, body: `Watch ${COLOR[other]}'s move first.` }
              : { head: 'Your turn', body: `${COLOR[other]} played ${theirSan}. Find the brilliant sacrifice.` }
            : at === 1
              ? { head: gotWhy ? "That's the idea" : 'Not quite the idea', body: phase === 'theirs' ? `Now watch ${COLOR[other]}'s reply.` : `${COLOR[other]} played ${theirSan}. ${mate ? (togo === 1 ? 'Find the checkmate.' : `Now finish it with checkmate. ${togo} moves to find.`) : togo === 1 ? 'Now prove it. One more to find.' : `Now prove it. ${togo} more to find.`}` }
              : { head: 'Keep going', body: phase === 'theirs' ? `${p.line[2 * at - 2]} is right.` : `${COLOR[other]} played ${theirSan}. ${togo === 1 ? (mate ? 'Find the checkmate.' : 'Find the last move.') : 'What now?'}` });

  // Before it's solved, only the moves made so far. After, the whole line, and each move is a button.
  const listed = attempt.done ? lines[review.line] : p.line.slice(0, asking || (phase === 'theirs' && at > 0) ? 2 * at - 1 : 2 * at);
  const end = lines[review.line].length;

  const takenBy = (color: 'w' | 'b') => {
    const { taken, ahead } = captures(view.fen, color);
    return (
      <div className={css.taken} aria-hidden>
        {taken.map((t, i) => <Piece key={i} color={color === 'w' ? 'b' : 'w'} type={t} />)}
        {ahead > 0 && <span className={css.ahead}>+{ahead}</span>}
      </div>
    );
  };

  const lineRow = (line: Line, label: string, side: string) => (
    <button type="button" aria-pressed={review.line === line} onClick={() => playLine(line)} className={`${css.btn} flex w-full items-center justify-between gap-3 text-left`}>
      <span className="font-bold">{label}</span>
      <span className={css.sub}>{side}</span>
    </button>
  );

  return (
    <div className={`${css.game} grid grid-cols-[minmax(0,560px)] justify-center gap-x-6 gap-y-3 lg:grid-cols-[clamp(320px,calc(100dvh-20rem),560px)_minmax(0,1fr)] lg:items-start`}>
      <div>
        <div className={`${css.bar} ${!attempt.done && phase === 'theirs' ? css.turn : ''}`}>
          <div aria-hidden className={`${css.avatar} ${css.bot}`}>♞</div>
          <div className="min-w-0">
            <div className={css.name}>My opponent <span>{COLOR[other]}, {p.ratings[1]}</span></div>
            <div className={css.sub}>
              {attempt.done ? 'good game' : phase === 'theirs' ? <><span className={css.think} />moving</> : asking ? 'surprised' : `played ${theirSan}`}
            </div>
          </div>
          {takenBy(other)}
        </div>

        <Board
          key={p.id}
          fen={view.fen}
          flipped={side === 'b'}
          disabled={!myTurn}
          hint={attempt.hint === at && myTurn ? turnAt(p, at).answer.from : undefined}
          flash={view.flash}
          last={view.last}
          onMove={onMove}
        />

        <div className={`${css.bar} ${myTurn || asking ? css.turn : ''}`}>
          <div aria-hidden className={css.avatar}>YOU</div>
          <div className="min-w-0">
            <div className={css.name}>You <span>{COLOR[side]}, in my seat ({p.ratings[0]})</span></div>
            <div className={css.sub}>{/* On a phone the card is below the fold, so the verdict shows here too. */}
              {attempt.done ? (solved ? 'solved it' : 'saw the answer') : asking ? 'Brilliant! Now pick why it works, below.' : !myTurn ? status.head : note ? `${note.head}. Your move.` : at === 0 ? 'Find the sacrifice' : `Your move, ${at + 1} of ${total}`}</div>
          </div>
          {takenBy(side)}
        </div>
      </div>

      <div className={css.card}>
        <div className="flex items-center justify-between gap-4">
          <span className={css.kicker}>{attempt.done ? 'Result' : `Move ${Math.min(at + 1, total)} of ${total}`}</span>
          <button type="button" className={css.quiet} onClick={toggleSound}>Sound: {sound ? 'on' : 'off'}</button>
        </div>
        {/* One step per move, with the "why?" after the first. */}
        <div className={`${css.steps} mt-3`} aria-hidden>
          {Array.from({ length: total + 1 }, (_, i) => {
            const now = at + (attempt.why === null ? 0 : 1);
            return <span key={i} className={`${css.step} ${i < now || solved ? css.stepDone : i === now && !attempt.done ? css.stepNow : ''}`} />;
          })}
        </div>
        <div role="status" className="mt-4 min-h-[5.25rem]">
          <h2 className="font-headline text-[1.75rem] font-semibold italic leading-tight">{status.head}</h2>
          <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{status.body}</p>
        </div>

        {attempt.done ? (
          <>
            <div className={own.why}>
              <p className={css.kicker}>
                The idea{attempt.why === null ? '' : gotWhy ? ': you got it' : ': you missed it'}
              </p>
              <p className="mt-1 text-sm font-bold">{p.why.options[p.why.answer]}</p>
              <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{p.why.because}</p>
            </div>
            <div className="mt-3 space-y-2">
              {lineRow('best', 'The winning line', mate ? 'Checkmate' : `${p.chance[0]}% to win`)}
              {lineRow('game', 'What happened in my game', p.result === 'won' ? 'I won' : p.result === 'drew' ? 'Draw' : 'I lost anyway')}
            </div>
            <div className={`${css.moves} mt-3`}>
              {numbered(p.fen, listed).map((m, i) => (
                <button key={i} type="button" className={`${css.move} ${review.at === i + 1 ? css.moveNow : ''}`} onClick={() => goTo(review.line, i + 1)}>{m}</button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className={css.btn} aria-label="Back one move" disabled={review.at === 0} onClick={() => goTo(review.line, review.at - 1)}>&#8592;</button>
              <button type="button" className={css.btn} aria-label="Forward one move" disabled={review.at >= end} onClick={() => goTo(review.line, review.at + 1)}>&#8594;</button>
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" className={`${css.btn} ${css.primary} flex-1`} onClick={another}>Another brilliant</button>
              {!practice && <button type="button" className={`${css.btn} flex-1`} onClick={share}>{copied ? 'Copied' : 'Share result'}</button>}
            </div>
            <p className={`${css.sub} mt-4`}>
              <a className={css.link} href={p.url} target="_blank" rel="noopener noreferrer">See the full game</a>
            </p>
          </>
        ) : asking ? (
          <div className="mt-3 space-y-2" role="group" aria-label="Why does it work?">
            {p.why.options.map((o, i) => (
              <button key={i} type="button" className={`${css.btn} block w-full text-left`} onClick={() => { pickWhy(i); if (total > 1) theirMove(p, 1, 900); }}>{o}</button>
            ))}
          </div>
        ) : (
          <>
            {out ? (
              <div className="mt-3 flex gap-2">
                <button type="button" className={`${css.btn} ${css.primary} flex-1`} onClick={() => { setNote(null); save({ ...attempt, ...moreTries(attempt) }); }}>{MAX_TRIES} more tries</button>
                <button type="button" className={`${css.btn} flex-1`} onClick={reveal}>Show the answer</button>
              </div>
            ) : (
              <>
                <p className={`${css.sub} flex items-center gap-2`}>
                  <span aria-hidden className="flex gap-1.5">
                    {Array.from({ length: MAX_TRIES }, (_, i) => (
                      <span key={i} className="h-2 w-2 rounded-full transition-colors" style={{ background: i < left ? 'var(--gold)' : 'rgba(255,255,255,.14)' }} />
                    ))}
                  </span>
                  {left} {left === 1 ? 'try' : 'tries'} left
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button type="button" className={css.btn} disabled={attempt.hint === at || !myTurn} onClick={() => save({ ...attempt, hint: at })}>Hint</button>
                  <button type="button" className={css.btn} disabled={!myTurn} onClick={() => open(index, attempt, 500)}>Replay</button>
                  <button type="button" className={css.btn} disabled={!myTurn} onClick={reveal}>Give up</button>
                </div>
              </>
            )}
            <div className={`${css.moves} mt-3 min-h-[1.9em]`}>
              {numbered(p.fen, listed).map((m, i) => <span key={i} className={css.move}>{m}</span>)}
            </div>
          </>
        )}

        <p className={`${css.sub} mt-3`}>
          {practice ? `My game from ${prettyDate(p.date)}, ${p.date.slice(0, 4)}.` : `Puzzle for ${prettyDate(today)}.`}
          {streak.maxStreak > 0 && ` Days in a row: ${liveStreak}. Best: ${streak.maxStreak}.`}
        </p>
      </div>
    </div>
  );
}
