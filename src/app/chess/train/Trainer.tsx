'use client';

import { useEffect, useRef, useState } from 'react';
import { dayKey } from '@/lib/tableTalk/game';
import { examples } from '@/lib/trainer/examples';
import { LESSONS, lessonFor, nextLesson } from '@/lib/trainer/lessons';
import { MATES, MIX, afterMate, nextMate } from '@/lib/trainer/mates';
import {
  MATE_LEVEL, SIZE, START_LEVEL, WEEK_GOAL, bank, dueIds, finish, fresh, parse, pick, pickMix, record, thisWeek,
  type LichessRow, type Mine, type Session, type State, type Theme,
} from '@/lib/trainer/trainer';
import Solver from './Solver';
import css from './train.module.css';

/** Daily lessons and mating patterns each keep their own save: level, misses and place in the course. */
type Track = 'daily' | 'mates';
const KEYS: Record<Track, string> = { daily: 'chess-train:v1', mates: 'chess-mates:v1' };
const LEVEL: Record<Track, number> = { daily: START_LEVEL, mates: MATE_LEVEL };
type Banks = Record<Track, ReturnType<typeof bank>>;

type Screen = 'home' | 'idea' | 'example' | 'puzzles' | 'results';

export default function Trainer() {
  const [puzzles, setPuzzles] = useState<Banks | null>(null);
  const [failed, setFailed] = useState(false);
  const [states, setStates] = useState<Record<Track, State>>(() => ({ daily: fresh(), mates: fresh(MATE_LEVEL) }));
  const [track, setTrack] = useState<Track>('daily');
  const [screen, setScreen] = useState<Screen>('home');
  const [part, setPart] = useState(0);
  /** The puzzle on screen, and the session it belongs to, which outlives state.now at the end. */
  const [at, setAt] = useState(0);
  const [last, setLast] = useState<Session | null>(null);
  const [today, setToday] = useState('');
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      import('@/lib/trainer/mine.json'), import('@/lib/trainer/lichess.json'),
      import('@/lib/trainer/mates-mine.json'), import('@/lib/trainer/mates-lichess.json'),
    ]).then(([m, l, mm, ml]) => {
      const b: Banks = {
        daily: bank(m.default as unknown as Mine[], l.default as unknown as LichessRow[]),
        mates: bank(mm.default as unknown as Mine[], ml.default as unknown as LichessRow[]),
      };
      const load = (t: Track) => {
        let raw: string | null = null;
        try { raw = window.localStorage.getItem(KEYS[t]); } catch { /* storage blocked: it just forgets */ }
        return parse(raw, (id) => !!b[t].get(id), LEVEL[t]);
      };
      setStates({ daily: load('daily'), mates: load('mates') });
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

  function save(t: Track, s: State) {
    setStates((all) => ({ ...all, [t]: s }));
    try { window.localStorage.setItem(KEYS[t], JSON.stringify(s)); } catch { /* see above */ }
  }

  if (failed) return <p className={css.text}>The puzzles didn&apos;t load. Refresh to try again.</p>;
  if (!puzzles) return <div className={`${css.home} h-72 animate-pulse rounded-xl bg-surface-container-low`} />;
  const state = states[track];
  const { get, mine } = puzzles[track];
  const days = [...new Set([...states.daily.days, ...states.mates.days])];

  function start(t: Track, lesson: Theme) {
    const day = dayKey();
    setToday(day);
    const { refs, rows, mine: own } = puzzles![t];
    const ids = lesson === 'mix'
      ? pickMix(states[t], day, refs, rows)
      : pick(states[t], lesson, day, refs, rows, examples(lesson, own).map((p) => p.id));
    const now = { lesson, ids, results: [], taught: false };
    save(t, { ...states[t], now });
    setTrack(t);
    setLast(now);
    setPart(0);
    setScreen('idea');
  }

  function resume(t: Track) {
    const now = states[t].now!;
    setTrack(t);
    setLast(now);
    setPart(0);
    setAt(now.results.length);
    setScreen(now.taught ? 'puzzles' : 'idea');
  }

  function toPuzzles() {
    if (state.now) save(track, { ...state, now: { ...state.now, taught: true } });
    setAt(0);
    setScreen('puzzles');
  }

  function solved(id: string, clean: boolean, secs: number) {
    const s = record(state, { id, clean, secs }, today, get(id)?.rating);
    setLast(s.now);
    // Saved as finished right away, so closing the page on the last explanation still counts.
    save(track, s.now && s.now.results.length === s.now.ids.length ? finish(s, today) : s);
  }

  const wrap = (body: React.ReactNode) => <div ref={top} tabIndex={-1} className="outline-none">{body}</div>;

  if (screen === 'idea' && last) {
    const l = lessonFor(last.lesson);
    return wrap(
      <div className={css.home}>
        <p className={css.eyebrow}>{track === 'mates' ? 'Mating pattern' : <>Today&apos;s idea</>}</p>
        <h2 className={css.title}>{l.title}</h2>
        <p className={css.text}>{l.why}</p>
        <p className={css.text}>{l.how}</p>
        <p className={css.rule}>{l.rule}</p>
        <button type="button" className={`${css.btn} ${css.primary} ${css.go}`} onClick={() => (examples(last.lesson, mine).length ? setScreen('example') : toPuzzles())}>
          {examples(last.lesson, mine).length ? 'Try it' : `Start the ${last.ids.length} puzzles`}
        </button>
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
        after={track === 'mates' ? afterMate(p) : undefined}
        nextLabel={at + 1 < last.ids.length ? 'Next' : 'See how you did'}
        onDone={(clean, secs) => solved(id, clean, secs)}
        onNext={() => (at + 1 < last.ids.length ? setAt(at + 1) : setScreen('results'))}
      />,
    );
  }

  const week = thisWeek(days, today);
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

  const { daily, mates } = states;
  const lesson = daily.now ? lessonFor(daily.now.lesson) : nextLesson(daily.done);
  const due = dueIds(daily, today).length;
  const trained = daily.days.includes(today);
  const mate = mates.now ? lessonFor(mates.now.lesson) : nextMate(mates.done);
  const mateDue = dueIds(mates, today).length;
  /** Practiced patterns, and how many of their puzzles are waiting to be solved clean. */
  const progress = (key: Theme) => {
    const ids = mates.seen.filter((id) => puzzles.mates.get(id)?.pattern === key);
    const missed = ids.filter((id) => mates.box[id]).length;
    return !ids.length ? 'New' : `${ids.length - missed} of ${ids.length} solid`;
  };
  return wrap(
    <div className={css.home}>
      <p className={css.eyebrow}>{daily.now ? 'Pick up where you left off' : trained ? 'Done for today. Next up' : "Today's session"}</p>
      <h2 className={css.title}>{lesson.title}</h2>
      <p className={css.text}>
        {daily.now
          ? `${daily.now.results.length} of ${daily.now.ids.length} puzzles done.`
          : `One short lesson, then ${SIZE} puzzles. About 15 minutes.${due ? ` ${due} you missed ${due === 1 ? 'is' : 'are'} ready to try again.` : ''}`}
      </p>
      <button type="button" className={`${css.btn} ${css.primary} ${css.go}`} onClick={() => (daily.now ? resume('daily') : start('daily', lesson.key))}>
        {daily.now ? 'Continue' : trained ? 'Do another' : 'Start'}
      </button>
      {weekRow}
      <details className={css.more}>
        <summary>Pick a different lesson</summary>
        {LESSONS.filter((l) => l.key !== lesson.key).map((l) => (
          <button key={l.key} type="button" className={css.pick} onClick={() => start('daily', l.key)}>{l.title}</button>
        ))}
      </details>

      <section className={css.second} aria-labelledby="mates">
        <p id="mates" className={css.eyebrow}>Mating patterns</p>
        <h2 className={css.subtitle}>{mate.title}</h2>
        <p className={css.text}>
          {mates.now
            ? `${mates.now.results.length} of ${mates.now.ids.length} puzzles done.`
            : `${mate.key === 'mix' ? `${SIZE} mates, and you spot the pattern.` : `See the pattern, then find it ${SIZE} times.`}${mateDue ? ` ${mateDue} you missed ${mateDue === 1 ? 'is' : 'are'} ready to try again.` : ''}`}
        </p>
        <button type="button" className={`${css.btn} ${css.go}`} onClick={() => (mates.now ? resume('mates') : start('mates', mate.key))}>
          {mates.now ? 'Continue' : 'Practice mates'}
        </button>
        <details className={css.more}>
          <summary>Pick a pattern</summary>
          {[MIX, ...MATES].map((l) => (
            <button key={l.key} type="button" className={css.pick} onClick={() => start('mates', l.key)}>
              {l.title}
              {l.key !== 'mix' && <span className={css.tally}>{progress(l.key)}</span>}
            </button>
          ))}
        </details>
      </section>
    </div>,
  );
}
