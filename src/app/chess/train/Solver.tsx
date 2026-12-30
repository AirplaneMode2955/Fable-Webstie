'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { judge, movesToFind, numbered, steps, tryMove, turnAt } from '@/lib/blunder/game';
import { prettyDate } from '@/lib/tableTalk/game';
import { tipFor, type Puzzle } from '@/lib/trainer/trainer';
import Board, { calm, type Arrow, type Flash } from '../../play/blunder-of-the-day/Board';
import { knock } from '../../play/blunder-of-the-day/sound';
import wood from '../../play/blunder-of-the-day/blunder.module.css';
import css from './train.module.css';

const COLOR = { w: 'White', b: 'Black' } as const;
/** A miss faster than this gets a nudge to slow down. */
const FAST = 10;

type View = { fen: string; last?: [string, string]; flash?: Flash };
type Props = {
  puzzle: Puzzle;
  /** Shown above the status: which puzzle this is. */
  top: ReactNode;
  ask?: { head: string; body: string };
  /** Replaces the usual explanation. */
  after?: string;
  nextLabel: string;
  /** Called once, when the answer is on the board. */
  onDone: (clean: boolean, secs: number) => void;
  onNext: () => void;
};

/** One puzzle, from the opponent's move to the explanation. Give it a new `key` for each puzzle. */
export default function Solver({ puzzle: p, top, ask, after, nextLabel, onDone, onNext }: Props) {
  const total = movesToFind(p);
  const [at, setAt] = useState(0);
  const [view, setView] = useState<View>({ fen: p.prev.fen });
  const [phase, setPhase] = useState<'theirs' | 'mine' | 'busy' | 'done'>('theirs');
  const [note, setNote] = useState<{ head: string; body: string } | null>(null);
  const [hint, setHint] = useState(false);
  const [clean, setClean] = useState(true);
  const [shown, setShown] = useState(false);
  const [step, setStep] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const began = useRef(0);
  const first = useRef<number | null>(null);
  const next = useRef<HTMLButtonElement>(null);

  function later(fn: () => void, ms: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, calm() ? Math.min(ms, 50) : ms);
  }

  /** The other side moves, then it's the solver's turn. */
  function theirMove(n: number, wait: number) {
    const { reply } = turnAt(p, n);
    setPhase('theirs');
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      knock(reply.san);
      later(() => { setPhase('mine'); began.current = performance.now(); }, 280);
    }, wait);
  }

  useEffect(() => {
    theirMove(0, 700);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (phase === 'done') next.current?.focus({ preventScroll: true }); }, [phase]);

  const think = () => Math.max(1, Math.round((performance.now() - began.current) / 1000));

  function end(ok: boolean) {
    setPhase('done');
    setHint(false);
    onDone(ok, first.current ?? think());
  }

  function onMove(from: string, to: string) {
    const r = tryMove(view.fen, from, to);
    if (!r || phase !== 'mine') return;
    const secs = think();
    first.current ??= secs;
    const { reply, answer } = turnAt(p, at);
    const v = judge(p, at, answer, from, to, r.mate);
    const san = r.move.san;
    const right = v === 'right';
    knock(san);
    setHint(false);
    setView({ fen: r.fen, flash: { from, to, tone: right || v === 'also' ? 'good' : 'bad' } });
    if (right) {
      setNote(null);
      if (r.mate || at + 1 === total) {
        setStep(p.line.length);
        end(clean);
      } else {
        setAt(at + 1);
        theirMove(at + 1, 650);
      }
      return;
    }
    setPhase('busy');
    if (v !== 'also') setClean(false);
    const quick = secs < FAST ? `That took ${secs} ${secs === 1 ? 'second' : 'seconds'}. Slow down: ` : '';
    setNote(
      v === 'also' ? { head: `${san} works too`, body: "There's another strong move here. Find that one." }
        : v === 'mine' ? { head: `${san} is what you played`, body: `${quick || 'Same trap. '}${quick ? 'what' : 'What'} can they do to it?` }
          : { head: `Not ${san}`, body: `${quick}${quick ? 'what' : 'What'} would they play back?` },
    );
    later(() => {
      setView({ fen: reply.fen, last: [reply.from, reply.to] });
      setPhase('mine');
      began.current = performance.now();
    }, 900);
  }

  function reveal() {
    first.current ??= think();
    setClean(false);
    setShown(true);
    setNote(null);
    goTo(0);
    end(false);
  }

  /** After the puzzle: put the board n moves into the answer. */
  function goTo(n: number) {
    const s = steps(p.fen, p.line)[n - 1];
    setStep(n);
    setView(s ? { fen: s.fen, last: [s.from, s.to] } : { fen: p.fen });
    if (s) knock(s.san);
  }

  const done = phase === 'done';
  const toMove = COLOR[p.reply ? (p.seat === 'w' ? 'b' : 'w') : p.seat];
  const status = done
    ? { head: shown ? `It was ${p.line[0]}` : clean ? 'Clean' : 'Got there', body: after ?? explain(p) }
    : note ?? (at > 0
        ? { head: 'Right. Keep going', body: at + 1 === total ? 'One more to find.' : `${total - at} more to find.` }
        : ask ?? (p.reply
            ? { head: `You played ${p.prev.san}`, body: `Now be ${toMove}. How do they punish it?` }
            : { head: `${toMove} to move`, body: `They just played ${p.prev.san}. Find the best move.` }));

  const best = steps(p.fen, p.line.slice(0, 1))[0];
  const arrows: Arrow[] = done && step === 0
    ? [{ move: best.from + best.to, tone: 'good' }, ...(p.played ? [{ move: p.played, tone: 'bad' as const }] : [])]
    : [];

  return (
    <div className={`${wood.game} ${css.layout}`}>
      <div className={css.status}>
        {top}
        <div role="status" className={css.say}>
          <h2 className={css.head}>{status.head}</h2>
          <p className={css.body}>{status.body}</p>
        </div>
      </div>
      <div className={css.board}>
        <Board
          fen={view.fen}
          flipped={p.seat === 'b'}
          disabled={phase !== 'mine'}
          hint={hint && phase === 'mine' ? turnAt(p, at).answer.from : undefined}
          flash={view.flash}
          arrows={arrows}
          last={view.last}
          onMove={onMove}
        />
      </div>
      <div className={css.controls}>
        {done ? (
          <>
            <button ref={next} type="button" className={`${css.btn} ${css.primary}`} onClick={onNext}>{nextLabel}</button>
            <div className={css.line}>
              <button type="button" className={css.btn} aria-label="Back one move" disabled={step === 0} onClick={() => goTo(step - 1)}>&#8592;</button>
              <span className={css.moves}>{numbered(p.fen, p.line).map((m, i) => <span key={i} className={i + 1 === step ? css.now : ''}>{m} </span>)}</span>
              <button type="button" className={css.btn} aria-label="Forward one move" disabled={step >= p.line.length} onClick={() => goTo(step + 1)}>&#8594;</button>
            </div>
            {p.mine && <a className={css.link} href={p.mine.url} target="_blank" rel="noopener noreferrer">See the full game</a>}
          </>
        ) : (
          <div className={css.pair}>
            <button type="button" className={css.btn} disabled={phase !== 'mine' || hint} onClick={() => { setHint(true); setClean(false); }}>Hint</button>
            <button type="button" className={css.btn} disabled={phase !== 'mine'} onClick={reveal}>Show me</button>
          </div>
        )}
      </div>
    </div>
  );
}

function explain(p: Puzzle): string {
  const m = p.mine;
  if (!m) return tipFor(p.tags);
  const when = `${prettyDate(m.date)}, ${m.date.slice(0, 4)}`;
  const drop = `from ${m.chance[0]}% to ${m.chance[1]}%`;
  return p.reply
    ? `Your game from ${when}. ${m.playedSan} took your winning chances ${drop}. ${m.line[0]} was better.`
    : `Your game from ${when}. You played ${m.playedSan}, and ${m.punish[0]} took your winning chances ${drop}.`;
}
