'use client';

import { useEffect, useRef, useState } from 'react';
import { dayKey } from '@/lib/tableTalk/game';
import { examples } from '@/lib/trainer/examples';
import { LESSONS, lessonFor, nextLesson } from '@/lib/trainer/lessons';
import {
  SIZE, WEEK_GOAL, bank, dueIds, finish, fresh, parse, pick, record, thisWeek,
  type LichessRow, type Mine, type Session, type State, type Theme,
} from '@/lib/trainer/trainer';
import Solver from './Solver';
import css from './train.module.css';

const KEY = 'chess-train:v1';

type Screen = 'home' | 'idea' | 'example' | 'puzzles' | 'results';

export default function Trainer() {
  const [puzzles, setPuzzles] = useState<ReturnType<typeof bank> | null>(null);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<State>(fresh);
  const [screen, setScreen] = useState<Screen>('home');
  const [part, setPart] = useState(0);
  /** The puzzle on screen, and the session it belongs to, which outlives state.now at the end. */
  const [at, setAt] = useState(0);
  const [last, setLast] = useState<Session | null>(null);
  const [today, setToday] = useState('');
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([import('@/lib/trainer/mine.json'), import('@/lib/trainer/lichess.json')]).then(([m, l]) => {
      const b = bank(m.default as unknown as Mine[], l.default as unknown as LichessRow[]);
      let raw: string | null = null;
      try { raw = window.localStorage.getItem(KEY); } catch { /* storage blocked: it just forgets */ }
      setState(parse(raw, (id) => !!b.get(id)));
      setToday(dayKey());
      setPuzzles(b);
    }, () => setFailed(true));
  }, []);

  // A new screen starts at its top, and screen readers land there.
  useEffect(() => {
    if (!puzzles) return;
    window.scrollTo({ top: 0 });
    if (screen !== 'home') top.current?.focus({ preventScroll: true });
  }, [screen, part, puzzles]);

  function save(s: State) {
    setState(s);
    try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* see above */ }
  }

  if (failed) return <p className={css.text}>The puzzles didn&apos;t load. Refresh to try again.</p>;
  if (!puzzles) return <div className={`${css.home} h-72 animate-pulse rounded-xl bg-surface-container-low`} />;
  const { get, mine, refs, rows } = puzzles;

  function start(lesson: Theme) {
    const day = dayKey();
    setToday(day);
    const skip = examples(lesson, mine).map((p) => p.id);
    const ids = pick(state, lesson, day, refs, rows, skip);
    const now = { lesson, ids, results: [], taught: false };
    save({ ...state, now });
    setLast(now);
    setPart(0);
    setScreen('idea');
  }

  function resume() {
    const now = state.now!;
    setLast(now);
    setPart(0);
    setAt(now.results.length);
    setScreen(now.taught ? 'puzzles' : 'idea');
  }

  function toPuzzles() {
    if (state.now) save({ ...state, now: { ...state.now, taught: true } });
    setAt(0);
    setScreen('puzzles');
  }

  function solved(id: string, clean: boolean, secs: number) {
    const s = record(state, { id, clean, secs }, today, get(id)?.rating);
    setLast(s.now);
    // Saved as finished right away, so closing the page on the last explanation still counts.
    save(s.now && s.now.results.length === s.now.ids.length ? finish(s, today) : s);
  }

  const wrap = (body: React.ReactNode) => <div ref={top} tabIndex={-1} className="outline-none">{body}</div>;

  if (screen === 'idea' && last) {
    const l = lessonFor(last.lesson);
    return wrap(
      <div className={css.home}>
        <p className={css.eyebrow}>Today&apos;s idea</p>
        <h2 className={css.title}>{l.title}</h2>
        <p className={css.text}>{l.why}</p>
        <p className={css.text}>{l.how}</p>
        <p className={css.rule}>{l.rule}</p>
        <button type="button" className={`${css.btn} ${css.primary} ${css.go}`} onClick={() => setScreen('example')}>Try it</button>
      </div>,
    );
  }

  if (screen === 'example' && last) {
    const ex = examples(last.lesson, mine);
    const p = ex[part];
    return wrap(
      <Solver
        key={p.id}
        puzzle={p}
        top={<div className={css.kicker}>Example {part + 1} of {ex.length}</div>}
        ask={p.ask}
        after={p.after}
        nextLabel={part + 1 < ex.length ? 'Next' : `Start the ${last.ids.length} puzzles`}
        onDone={() => {}}
        onNext={() => (part + 1 < ex.length ? setPart(part + 1) : toPuzzles())}
      />,
    );
  }

  if (screen === 'puzzles' && last) {
    const id = last.ids[at];
    const p = get(id)!;
    return wrap(
      <Solver
        key={id}
        puzzle={p}
        top={
          <div className={css.kicker}>
            <span>{at + 1} of {last.ids.length}</span>
            <span className={css.pips} aria-hidden>
              {last.ids.map((x, i) => {
                const r = last.results[i];
                return <span key={x} className={`${css.pip} ${r ? (r.clean ? css.pipGood : css.pipMiss) : i === at ? css.pipNow : ''}`} />;
              })}
            </span>
          </div>
        }
        nextLabel={at + 1 < last.ids.length ? 'Next' : 'See how you did'}
        onDone={(clean, secs) => solved(id, clean, secs)}
        onNext={() => (at + 1 < last.ids.length ? setAt(at + 1) : setScreen('results'))}
      />,
    );
  }

  const week = thisWeek(state.days, today);
  const weekRow = (
    <div className={css.week}>
      <span className={css.dots} aria-hidden>
        {Array.from({ length: WEEK_GOAL }, (_, i) => <span key={i} className={`${css.dot} ${i < week ? css.dotOn : ''}`} />)}
      </span>
      {week >= WEEK_GOAL ? `${week} days this week. Goal met.` : `${week} of ${WEEK_GOAL} days this week`}
    </div>
  );

  if (screen === 'results' && last) {
    const clean = last.results.filter((r) => r.clean).length;
    const secs = last.results.map((r) => r.secs).sort((a, b) => a - b);
    const mid = secs[Math.floor(secs.length / 2)];
    const missed = last.results.length - clean;
    return wrap(
      <div className={css.home}>
        <p className={css.eyebrow}>{lessonFor(last.lesson).title}</p>
        <h2 className={css.title}>{clean} of {last.results.length} clean</h2>
        <p className={css.text}>
          {missed ? `The ${missed === 1 ? 'one' : missed} you missed will come back, starting tomorrow. ` : 'Nothing to review. '}
          You usually took about {mid} {mid === 1 ? 'second' : 'seconds'} before your first move.
        </p>
        <p className={css.rule}>{lessonFor(last.lesson).rule}</p>
        {weekRow}
        <button type="button" className={`${css.btn} ${css.primary} ${css.go}`} onClick={() => setScreen('home')}>Done</button>
      </div>,
    );
  }

  const lesson = state.now ? lessonFor(state.now.lesson) : nextLesson(state.done);
  const due = dueIds(state, today).length;
  const trained = state.days.includes(today);
  return wrap(
    <div className={css.home}>
      <p className={css.eyebrow}>{state.now ? 'Pick up where you left off' : trained ? 'Done for today. Next up' : "Today's session"}</p>
      <h2 className={css.title}>{lesson.title}</h2>
      <p className={css.text}>
        {state.now
          ? `${state.now.results.length} of ${state.now.ids.length} puzzles done.`
          : `One short lesson, then ${SIZE} puzzles. About 15 minutes.${due ? ` ${due} you missed ${due === 1 ? 'is' : 'are'} ready to try again.` : ''}`}
      </p>
      <button type="button" className={`${css.btn} ${css.primary} ${css.go}`} onClick={() => (state.now ? resume() : start(lesson.key))}>
        {state.now ? 'Continue' : trained ? 'Do another' : 'Start'}
      </button>
      {weekRow}
      <details className={css.more}>
        <summary>Pick a different lesson</summary>
        {LESSONS.filter((l) => l.key !== lesson.key).map((l) => (
          <button key={l.key} type="button" className={css.pick} onClick={() => start(l.key)}>{l.title}</button>
        ))}
      </details>
    </div>,
  );
}
