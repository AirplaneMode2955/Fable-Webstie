'use client';

import { useEffect, useRef, useState } from 'react';
import puzzleData from '@/lib/blunder/puzzles.json';
import {
  MAX_TRIES,
  applyVerdict,
  dailyIndex,
  judge,
  newAttempt,
  numbered,
  parseAttempt,
  shareText,
  sideToMove,
  tryMove,
  type Attempt,
  type BlunderPuzzle,
} from '@/lib/blunder/game';
import { dayKey, emptyState, isConsecutive, parseState, prettyDate, recordDaily, type GameState } from '@/lib/tableTalk/game';
import Board, { type Arrow } from './Board';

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

const btn = 'rounded-full border border-primary/30 px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-40 disabled:hover:bg-transparent';
const btnMain = 'rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-fixed';

export default function Blunder() {
  const [today, setToday] = useState<string | null>(null);
  const [streak, setStreak] = useState<GameState>(emptyState());
  const [index, setIndex] = useState(0);
  const [practice, setPractice] = useState(false);
  const [attempt, setAttempt] = useState<Attempt>(newAttempt(''));
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<{ fen: string; squares: string[]; tone: 'good' | 'bad' } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  // The day comes from the visitor's clock, so pick the puzzle after mount.
  useEffect(() => {
    const day = dayKey();
    const i = dailyIndex(day, puzzles.length);
    setToday(day);
    setIndex(i);
    setStreak(parseState(read(STREAK_KEY)));
    setAttempt(parseAttempt(read(ATTEMPT_KEY), `${day}:${puzzles[i].id}`));
    return () => window.clearTimeout(timer.current);
  }, []);

  if (!today) return <div className="aspect-square max-w-xl animate-pulse rounded-2xl bg-surface-container-low" />;

  const p = puzzles[index];
  const side = sideToMove(p.fen);
  const color = side === 'w' ? 'White' : 'Black';
  const triesLeft = MAX_TRIES - attempt.wrong.length;
  const solved = attempt.done === 'solved';

  function save(next: Attempt) {
    setAttempt(next);
    if (practice) return;
    write(ATTEMPT_KEY, next);
    if (next.done) {
      const s = recordDaily(streak, today!, next.done === 'solved' ? MAX_TRIES - next.wrong.length : 0);
      setStreak(s);
      write(STREAK_KEY, s);
    }
  }

  function onMove(from: string, to: string) {
    const r = tryMove(p.fen, from, to);
    if (!r || attempt.done || preview) return;
    const v = judge(p, from, to, r.mate);
    const next = applyVerdict(attempt, v, from + to);
    setPreview({ fen: r.fen, squares: [from, to], tone: v === 'right' ? 'good' : 'bad' });
    setNote(
      v === 'right'
        ? `${r.move.san} is right.`
        : v === 'mine'
          ? `${r.move.san} is exactly what I played. It did not go well.`
          : `Not ${r.move.san}. Something better is there.`,
    );
    timer.current = window.setTimeout(() => {
      setPreview(null);
      save(next);
    }, 900);
  }

  function another() {
    let i = index;
    while (i === index && puzzles.length > 1) i = Math.floor(Math.random() * puzzles.length);
    setPractice(true);
    setIndex(i);
    setAttempt(newAttempt(puzzles[i].id));
    setNote('');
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

  const arrows: Arrow[] = attempt.done && !preview
    ? [{ move: p.played, tone: 'bad' }, { move: p.best[0], tone: 'good' }]
    : [];
  // A streak only counts if the last solve was today or yesterday.
  const last = streak.lastCompletedDate;
  const liveStreak = last && (last === today || isConsecutive(last, today)) ? streak.streak : 0;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-12">
      <Board
        key={p.id}
        fen={preview?.fen ?? p.fen}
        flipped={side === 'b'}
        disabled={!!attempt.done || !!preview}
        hint={attempt.hint && !attempt.done && !preview ? p.best[0].slice(0, 2) : undefined}
        flash={preview}
        arrows={arrows}
        onMove={onMove}
      />

      <div>
        <p className="font-label text-xs uppercase tracking-luxe text-outline">
          {practice ? 'Practice' : prettyDate(today)} · {p.speed} · I was {p.ratings[0]}, they were {p.ratings[1]}
        </p>

        {!attempt.done ? (
          <>
            <h2 className="mt-3 font-headline text-3xl italic text-primary md:text-4xl">I blew this one. Can you do better?</h2>
            <p className="mt-3 text-on-surface-variant">
              I&apos;m {color}, and it&apos;s my move. {p.mateIn ? 'There is a checkmate in here.' : 'One move is much better than the rest.'}
            </p>
            <p className="mt-6 min-h-6 text-sm text-secondary" role="status">{note}</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-on-surface-variant">
              Tries left
              <span aria-hidden className="flex gap-1.5">
                {Array.from({ length: MAX_TRIES }, (_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < triesLeft ? 'bg-primary' : 'bg-white/15'}`} />
                ))}
              </span>
              <span className="sr-only">{triesLeft}</span>
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className={btn} disabled={attempt.hint} onClick={() => save({ ...attempt, hint: true })}>
                {attempt.hint ? 'Move the ringed piece' : 'Hint'}
              </button>
              <button type="button" className={btn} disabled={!!preview} onClick={() => save({ ...attempt, done: 'missed' })}>
                Show me
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-3 font-headline text-3xl italic text-primary md:text-4xl" role="status">
              {solved ? `Solved in ${attempt.wrong.length + 1}. Better than me.` : 'It got both of us.'}
            </h2>
            <dl className="mt-6 space-y-5">
              <div className="border-l-4 border-[#7fd493] pl-4">
                <dt className="text-sm text-on-surface-variant">
                  The move{p.mateIn ? `: checkmate in ${p.mateIn}` : `: ${p.chance[0]}% winning chances`}
                </dt>
                <dd className="mt-1 text-lg font-semibold">{p.bestSan}</dd>
                {p.line.length > 1 && <dd className="mt-1 text-sm text-on-surface-variant">{numbered(p.fen, p.line)}</dd>}
              </div>
              <div className="border-l-4 border-[#e2725b] pl-4">
                <dt className="text-sm text-on-surface-variant">What I played: {p.chance[1]}% winning chances</dt>
                <dd className="mt-1 text-lg font-semibold">{p.playedSan}</dd>
                <dd className="mt-1 text-sm text-on-surface-variant">Best reply: {numbered(p.fen, [p.playedSan, ...p.punish])}</dd>
              </div>
            </dl>
            <p className="mt-5 text-on-surface-variant">
              {p.result === 'won' ? 'Somehow I still won' : p.result === 'drew' ? 'It ended in a draw' : 'I lost'}{' '}
              {p.movesLeft <= 1 ? 'almost immediately' : `${p.movesLeft} moves later`}.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {!practice && (
                <button type="button" className={btnMain} onClick={share}>{copied ? 'Copied' : 'Share result'}</button>
              )}
              <button type="button" className={practice ? btnMain : btn} onClick={another}>Another blunder</button>
              <a className={btn} href={p.url} target="_blank" rel="noopener noreferrer">See the full game</a>
            </div>
          </>
        )}

        {streak.maxStreak > 0 && (
          <p className="mt-8 text-sm text-outline">
            Days played in a row: {liveStreak}. Best: {streak.maxStreak}.
          </p>
        )}
      </div>
    </div>
  );
}
