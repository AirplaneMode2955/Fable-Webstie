'use client';

import { useEffect, useRef, useState } from 'react';
import puzzleData from '@/lib/blunder/puzzles.json';
import {
  MAX_TRIES,
  applyVerdict,
  captures,
  dailyIndex,
  found,
  isOut,
  judge,
  missText,
  misses,
  moreTries,
  movesToFind,
  newAttempt,
  numbered,
  parseAttempt,
  shareText,
  sideToMove,
  steps,
  triesLeft,
  tryMove,
  type Attempt,
  type BlunderPuzzle,
} from '@/lib/blunder/game';
import { dayKey, emptyState, isConsecutive, parseState, prettyDate, recordDaily, type GameState } from '@/lib/tableTalk/game';
import Board, { calm, type Arrow, type Flash } from './Board';
import Piece from './Piece';
import css from './blunder.module.css';
import { knock } from './sound';

const puzzles = puzzleData as unknown as BlunderPuzzle[];
const STREAK_KEY = 'blunder:v1';
const ATTEMPT_KEY = 'blunder:attempt';
const SOUND_KEY = 'blunder:sound';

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

/** What the board shows right now. */
type View = { fen: string; last?: [string, string]; flash?: Flash };
type Line = 'best' | 'played';

/** The position on the visitor's move number `at`, and the opponent's move that led to it. */
function turnAt(p: BlunderPuzzle, at: number) {
  const all = steps(p.fen, p.line);
  const before = at === 0 ? p.prev.fen : all[2 * at - 2].fen;
  return { before, reply: at === 0 ? steps(p.prev.fen, [p.prev.san])[0] : all[2 * at - 1], answer: all[2 * at] };
}

export default function Blunder() {
  const [today, setToday] = useState<string | null>(null);
  const [streak, setStreak] = useState<GameState>(emptyState());
  const [index, setIndex] = useState(0);
  const [practice, setPractice] = useState(false);
  const [attempt, setAttempt] = useState<Attempt>(newAttempt(''));
  const [view, setView] = useState<View>({ fen: puzzles[0].fen });
  /** theirs: the opponent is moving. mine: the visitor's turn. busy: judging a move. */
  const [phase, setPhase] = useState<'theirs' | 'mine' | 'busy'>('theirs');
  const [note, setNote] = useState<{ head: string; body: string } | null>(null);
  /** After the puzzle: which line is on the board, and how many moves in. */
  const [review, setReview] = useState<{ line: Line; at: number }>({ line: 'best', at: 0 });
  const [copied, setCopied] = useState(false);
  const [sound, setSound] = useState(true);
  const soundOn = useRef(true);
  const timer = useRef<number | undefined>(undefined);

  function later(fn: () => void, ms: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  }
  const play = (san: string) => { if (soundOn.current) knock(san); };

  /** Play the opponent's move, then hand over the turn. */
  function theirMove(p: BlunderPuzzle, at: number, wait: number) {
    const { reply } = turnAt(p, at);
    setPhase('theirs');
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      play(reply.san);
      later(() => setPhase('mine'), calm() ? 0 : 280);
    }, calm() ? 0 : wait);
  }
  /** Go back to before the opponent's last move and show it again. */
  function intro(p: BlunderPuzzle, at: number, wait: number) {
    setNote(null);
    setView({ fen: turnAt(p, at).before });
    theirMove(p, at, wait);
  }

  // The day comes from the visitor's clock, so pick the puzzle after mount.
  useEffect(() => {
    const day = dayKey();
    const i = dailyIndex(day, puzzles.length);
    const p = puzzles[i];
    const saved = parseAttempt(read(ATTEMPT_KEY), `${day}:${p.id}`, movesToFind(p));
    soundOn.current = read(SOUND_KEY) !== 'false';
    setSound(soundOn.current);
    setToday(day);
    setIndex(i);
    setStreak(parseState(read(STREAK_KEY)));
    setAttempt(saved);
    if (saved.done) setView({ fen: p.fen });
    // On a first visit the site's loading screen covers the board for about two seconds.
    else intro(p, found(saved), Math.max(700, 2700 - performance.now()));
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
  const out = isOut(attempt) && phase === 'mine';
  const solved = attempt.done === 'solved';
  const myTurn = !attempt.done && phase === 'mine' && !out;
  const lines: Record<Line, string[]> = { best: p.line, played: [p.playedSan, ...p.punish] };

  function save(next: Attempt) {
    setAttempt(next);
    if (practice) return;
    write(ATTEMPT_KEY, next);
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
    setView(s ? { fen: s.fen, last: [s.from, s.to] } : { fen: p.fen });
    if (s) play(s.san);
  }
  function playLine(line: Line, n = 1) {
    goTo(line, n);
    if (!calm() && n < lines[line].length) later(() => playLine(line, n + 1), 850);
  }

  function onMove(from: string, to: string) {
    const r = tryMove(view.fen, from, to);
    if (!r || !myTurn) return;
    const { reply, answer } = turnAt(p, at);
    const v = judge(p, at, answer, from, to, r.mate);
    const san = r.move.san;
    const right = v === 'right';
    const next = applyVerdict(attempt, v, r.mate || at + 1 === total);
    const flash: Flash = { from, to, tone: right || v === 'also' ? 'good' : 'bad' };
    play(san);
    setPhase('busy');
    setView({ fen: r.fen, flash });

    // Saved right away, so leaving mid-reply doesn't lose the move or hand back a try.
    save(next);
    if (right) {
      setNote(null);
      if (!next.done) theirMove(p, at + 1, 650);
      else {
        setReview({ line: 'best', at: p.line.length });
        later(() => setPhase('mine'), 0);
      }
      return;
    }
    const again = triesLeft(next) === 0 ? '' : ' Try again.';
    setNote(
      v === 'also'
        ? { head: `${san} is good too`, body: "There's another strong move. Find that one. No try lost." }
        : v === 'mine'
          ? { head: `${san} is what I played`, body: `It did not go well.${again}` }
          : { head: `Not ${san}`, body: `Something better is there.${again}` },
    );
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      setPhase('mine');
    }, 800);
  }

  function reveal() {
    save({ ...attempt, done: 'missed' });
    setNote(null);
    goTo('best', 0);
    if (!calm()) later(() => playLine('best'), 1800);
  }

  function another() {
    let i = index;
    while (i === index && puzzles.length > 1) i = Math.floor(Math.random() * puzzles.length);
    setPractice(true);
    setIndex(i);
    setAttempt(newAttempt(puzzles[i].id));
    setReview({ line: 'best', at: 0 });
    intro(puzzles[i], 0, 800);
  }

  function toggleSound() {
    soundOn.current = !sound;
    setSound(!sound);
    write(SOUND_KEY, !sound);
    play('');
  }

  async function share() {
    const text = shareText(today!, attempt);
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
    ? [{ move: steps(p.fen, p.line.slice(0, 1)).map((s) => s.from + s.to)[0], tone: 'good' }, { move: p.played, tone: 'bad' }]
    : [];
  // A streak only counts if the last solve was today or yesterday.
  const last = streak.lastCompletedDate;
  const liveStreak = last && (last === today || isConsecutive(last, today)) ? streak.streak : 0;

  const theirSan = at === 0 ? p.prev.san : p.line[2 * at - 1];
  const togo = total - at;
  const status = attempt.done
    ? solved
      ? { head: misses(attempt) ? 'Solved' : 'Solved clean', body: `${at} ${at === 1 ? 'move' : 'moves'}, ${missText(misses(attempt))}. You played it better than I did.` }
      : { head: `It was ${p.line[0]}`, body: 'It got both of us.' }
    : out
      ? { head: 'Out of tries', body: 'Keep going, or see the answer?' }
      : phase === 'theirs'
        ? at === 0
          ? { head: `You're ${COLOR[side]}`, body: `Watch ${COLOR[other]}'s move first.` }
          : { head: `${p.line[2 * at - 2]} is right`, body: togo === 1 ? 'One more to find.' : `${togo} more to find.` }
        : note ?? (at === 0
            ? { head: 'Your turn', body: `${COLOR[other]} played ${theirSan}. ${p.mateIn === total ? `Find the checkmate in ${total}.` : `Find the best move, then keep going. ${total} to find.`}` }
            : { head: 'Keep going', body: `${COLOR[other]} played ${theirSan}. ${togo === 1 ? 'Find the last move.' : 'What now?'}` });

  // Before it's solved, only the moves made so far. After, the whole line, and each move is a button.
  const listed = attempt.done ? lines[review.line] : p.line.slice(0, phase === 'theirs' && at > 0 ? 2 * at - 1 : 2 * at);

  const takenBy = (color: 'w' | 'b') => {
    const { taken, ahead } = captures(view.fen, color);
    return (
      <div className={css.taken} aria-hidden>
        {taken.map((t, i) => <Piece key={i} color={color === 'w' ? 'b' : 'w'} type={t} />)}
        {ahead > 0 && <span className={css.ahead}>+{ahead}</span>}
      </div>
    );
  };

  const lineRow = (line: Line, label: string, chance: string, tone: string) => (
    <button type="button" aria-pressed={review.line === line} onClick={() => playLine(line)} className={`${css.btn} flex w-full items-center gap-3 text-left`}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tone }} />
      <span className="min-w-0 flex-1">
        <span className={`block ${css.sub}`}>{label}</span>
        <span className="block text-base font-bold">{lines[line][0]}</span>
      </span>
      <span className={css.sub}>{chance}</span>
    </button>
  );
  const end = lines[review.line].length;

  return (
    <div className={`${css.game} grid grid-cols-[minmax(0,560px)] justify-center gap-x-6 gap-y-3 lg:grid-cols-[clamp(320px,calc(100dvh-20rem),560px)_minmax(0,1fr)] lg:items-start`}>
      <div>
        <div className={`${css.bar} ${!attempt.done && phase === 'theirs' ? css.turn : ''}`}>
          <div aria-hidden className={`${css.avatar} ${css.bot}`}>♞</div>
          <div className="min-w-0">
            <div className={css.name}>My opponent <span>{COLOR[other]}, {p.ratings[1]}</span></div>
            <div className={css.sub}>
              {attempt.done ? 'good game' : phase === 'theirs' ? <><span className={css.think} />moving</> : `played ${theirSan}`}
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
          arrows={arrows}
          last={view.last}
          onMove={onMove}
        />

        <div className={`${css.bar} ${myTurn ? css.turn : ''}`}>
          <div aria-hidden className={css.avatar}>YOU</div>
          <div className="min-w-0">
            <div className={css.name}>You <span>{COLOR[side]}, in my seat ({p.ratings[0]})</span></div>
            <div className={css.sub}>{/* On a phone the card is below the fold, so the verdict shows here too. */}
              {attempt.done ? (solved ? 'solved it' : 'missed it too') : !myTurn ? status.head : note ? `${note.head}. Your move.` : `Your move, ${at + 1} of ${total}`}</div>
          </div>
          {takenBy(side)}
        </div>
      </div>

      <div className={css.card}>
        <div className="flex items-center justify-between gap-4">
          <span className={css.kicker}>{attempt.done ? 'Result' : `Move ${Math.min(at + 1, total)} of ${total}`}</span>
          <button type="button" className={css.quiet} onClick={toggleSound}>Sound: {sound ? 'on' : 'off'}</button>
        </div>
        <div className={`${css.steps} mt-3`} aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`${css.step} ${i < at || solved ? css.stepDone : i === at && !attempt.done ? css.stepNow : ''}`} />
          ))}
        </div>
        <div role="status" className="mt-4 min-h-[5.25rem]">
          <h2 className="font-headline text-[1.75rem] font-semibold italic leading-tight">{status.head}</h2>
          <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{status.body}</p>
        </div>

        {attempt.done ? (
          <>
            <div className="mt-3 space-y-2">
              {lineRow('best', 'Best line', p.mateIn ? `Mate in ${p.mateIn}` : `${p.chance[0]}% to win`, 'var(--good)')}
              {lineRow('played', 'What I played', `${p.chance[1]}% to win`, 'var(--bad)')}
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
              <button type="button" className={`${css.btn} ${css.primary} flex-1`} onClick={another}>Another blunder</button>
              {!practice && <button type="button" className={`${css.btn} flex-1`} onClick={share}>{copied ? 'Copied' : 'Share result'}</button>}
            </div>
            <p className={`${css.sub} mt-4`}>
              {p.result === 'won' ? 'Somehow I still won' : p.result === 'drew' ? 'It ended in a draw' : 'I lost'}{' '}
              {p.movesLeft <= 1 ? 'almost immediately' : `${p.movesLeft} moves later`}.{' '}
              <a className={css.link} href={p.url} target="_blank" rel="noopener noreferrer">See the full game</a>
            </p>
          </>
        ) : (
          <>
            {out ? (
              <div className="mt-3 flex gap-2">
                <button type="button" className={`${css.btn} ${css.primary} flex-1`} onClick={() => { setNote(null); save(moreTries(attempt)); }}>{MAX_TRIES} more tries</button>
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
                  <button type="button" className={css.btn} disabled={!myTurn} onClick={() => intro(p, at, 500)}>Replay</button>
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
