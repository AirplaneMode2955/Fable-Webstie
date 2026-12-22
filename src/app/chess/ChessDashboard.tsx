'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHESS_USERNAME, howLabel, type Game, type TimeClass } from '@/lib/chessStats/parse';
import { loadChessData, type PlayerStats } from '@/lib/chessStats/fetch';
import {
  averageAccuracy,
  averageLength,
  bestWin,
  byColor,
  byRatingGap,
  byTimeOfDay,
  byWeekday,
  endings,
  filterGames,
  monthlyActivity,
  dailyCounts,
  weekHourGrid,
  openings,
  ratingSeries,
  record,
  rivals,
  scorePct,
  streaks,
  type RangeKey,
  type TcKey,
} from '@/lib/chessStats/stats';
import {
  ACTIVITY_LEGEND,
  ActivityColumns,
  C,
  CalendarHeat,
  CountBars,
  HeatLegend,
  Legend,
  RatingChart,
  WDL_LEGEND,
  WdlRows,
  WeekHourHeat,
  hourLabel,
  pct,
  type Series,
} from '@/components/chess/charts';

const TC_ORDER: TimeClass[] = ['rapid', 'blitz', 'bullet', 'daily'];
const TC_LABEL: Record<TimeClass, string> = { rapid: 'Rapid', blitz: 'Blitz', bullet: 'Bullet', daily: 'Daily' };
const RANGES: { key: RangeKey; label: string }[] = [
  { key: 'all', label: 'All time' },
  { key: '365', label: '12 months' },
  { key: '90', label: '90 days' },
  { key: '30', label: '30 days' },
];
const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PROFILE = `https://www.chess.com/member/${CHESS_USERNAME}`;

type Status = { kind: 'loading'; done: number; total: number } | { kind: 'error'; message: string } | { kind: 'ready' };

// ── small building blocks ──────────────────────────────────────

function Card({ title, sub, children, className = '', aside }: { title: string; sub?: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-white/5 bg-surface-container-low p-5 md:p-6 ${className}`}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl text-on-surface">{title}</h2>
          {sub && <p className="mt-1 text-sm text-on-surface-variant">{sub}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-surface-container-low p-5">
      <div className="font-label text-[11px] uppercase tracking-luxe text-on-surface/50">{label}</div>
      <div className="mt-2 font-headline text-3xl text-on-surface tabular-nums">{value}</div>
      {note && <div className="mt-1 text-xs text-on-surface-variant">{note}</div>}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-full border border-white/10 bg-surface-container-lowest/60 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={`rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors ${
            value === o.key ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ResultPill({ g }: { g: Game }) {
  const map = { win: ['W', C.win], draw: ['D', C.draw], loss: ['L', C.loss] } as const;
  const [letter, color] = map[g.result];
  return (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold text-[#0f140f]"
      style={{ background: color }}
      aria-label={g.result}
    >
      {letter}
    </span>
  );
}

function TableToggle({ children }: { children: React.ReactNode }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer select-none text-xs text-on-surface/50 hover:text-primary">View as table</summary>
      <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-white/5">{children}</div>
    </details>
  );
}

const day = (t: number) => new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// ── the dashboard ──────────────────────────────────────────────

export default function ChessDashboard() {
  const [games, setGames] = useState<Game[]>([]);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'loading', done: 0, total: 0 });
  const [tc, setTc] = useState<TcKey>('all');
  const [range, setRange] = useState<RangeKey>('all');
  const [monthMode, setMonthMode] = useState<'games' | 'days'>('games');
  const [year, setYear] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setStatus({ kind: 'loading', done: 0, total: 0 });
    loadChessData((done, total) => setStatus({ kind: 'loading', done, total }), ctl.signal)
      .then((r) => {
        setGames(r.games);
        setStats(r.stats);
        setStatus({ kind: 'ready' });
      })
      .catch((e: unknown) => {
        if (ctl.signal.aborted) return;
        setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Something went wrong.' });
      });
  }, []);

  useEffect(() => {
    load();
    return () => abort.current?.abort();
  }, [load]);

  const tcsPresent = useMemo(() => TC_ORDER.filter((t) => games.some((g) => g.tc === t)), [games]);
  const now = useMemo(() => Math.floor(Date.now() / 1000), [games]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = useMemo(() => filterGames(games, { tc, range, now }), [games, tc, range, now]);

  const d = useMemo(() => {
    const rec = record(view);
    const series: Series[] = [];
    const rs = ratingSeries(view);
    for (const t of TC_ORDER) {
      const pts = rs[t];
      if (pts && pts.length > 1) series.push({ key: t, label: TC_LABEL[t], color: C[t], points: pts });
    }
    const op = openings(view, view.length > 150 ? 4 : 2);
    return {
      rec,
      series,
      months: monthlyActivity(view),
      daily: dailyCounts(view),
      grid: weekHourGrid(view),
      colors: byColor(view),
      ends: endings(view),
      white: op.filter((o) => o.color === 'white').slice(0, 7),
      black: op.filter((o) => o.color === 'black').slice(0, 7),
      tod: byTimeOfDay(view),
      wd: byWeekday(view),
      gap: byRatingGap(view),
      streak: streaks(view),
      allStreak: streaks(games),
      best: bestWin(view),
      acc: averageAccuracy(view),
      len: averageLength(view),
      rivals: rivals(view, 3).slice(0, 5),
      recent: view.slice(-10).reverse(),
    };
  }, [view, games]);

  // Current rating per time class: the stats endpoint when it answered, else the last rated game.
  const current = useMemo(
    () =>
      tcsPresent.map((t) => {
        const block = stats?.[`chess_${t}` as const];
        const last = [...games].reverse().find((g) => g.tc === t && g.rated);
        return { t, rating: block?.last?.rating ?? last?.myRating ?? 0, best: block?.best?.rating };
      }),
    [tcsPresent, stats, games],
  );

  const years = useMemo(() => {
    const ys = [...new Set([...d.daily.keys()].map((k) => Number(k.slice(0, 4))))].sort((a, b) => b - a);
    return ys.length ? ys : [new Date().getFullYear()];
  }, [d.daily]);
  const shownYear = year !== null && years.includes(year) ? year : years[0];
  const yearStats = useMemo(() => {
    let days = 0;
    let games = 0;
    for (const [k, n] of d.daily) {
      if (!k.startsWith(String(shownYear))) continue;
      days++;
      games += n;
    }
    return { days, games };
  }, [d.daily, shownYear]);
  const busiest = useMemo(() => {
    let best: { d: number; h: number; n: number } | null = null;
    d.grid.forEach((row, di) => row.forEach((n, h) => { if (n && (!best || n > best.n)) best = { d: di, h, n }; }));
    return best as { d: number; h: number; n: number } | null;
  }, [d.grid]);

  if (status.kind === 'loading') {
    const p = status.total ? status.done / status.total : 0;
    return (
      <div className="mx-auto max-w-md py-24 text-center" aria-live="polite">
        <div className="font-label text-xs uppercase tracking-luxe text-on-surface/50">Pulling games from Chess.com</div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/5">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(4, p * 100)}%` }} />
        </div>
        <p className="mt-3 text-sm text-on-surface-variant tabular-nums">
          {status.total ? `${status.done} of ${status.total} months` : 'Finding archives…'}
        </p>
      </div>
    );
  }

  if (status.kind === 'error') {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h2 className="font-headline text-2xl">Chess.com didn&apos;t answer</h2>
        <p className="mt-3 text-sm text-on-surface-variant">{status.message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={load} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary">
            Try again
          </button>
          <a href={PROFILE} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/15 px-5 py-2 text-sm">
            Open profile
          </a>
        </div>
      </div>
    );
  }

  const tcOptions: { key: TcKey; label: string }[] = [{ key: 'all', label: 'All' }, ...tcsPresent.map((t) => ({ key: t, label: TC_LABEL[t] }))];
  const streakText = d.streak.current
    ? `${d.streak.current.n} ${d.streak.current.result === 'win' ? 'W' : d.streak.current.result === 'loss' ? 'L' : 'D'}`
    : '—';

  return (
    <div className="space-y-6">
      {/* Filters: one row above every chart */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Segmented label="Time control" value={tc} options={tcOptions} onChange={setTc} />
          <Segmented label="Date range" value={range} options={RANGES} onChange={setRange} />
        </div>
        <a href={PROFILE} target="_blank" rel="noopener noreferrer" className="text-xs text-on-surface/50 hover:text-primary">
          Live from Chess.com · @{CHESS_USERNAME} ↗
        </a>
      </div>

      {/* Current ratings */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {current.map((c) => (
          <Stat
            key={c.t}
            label={`${TC_LABEL[c.t]} rating`}
            value={c.rating || '—'}
            note={c.best ? `Peak ${c.best}` : undefined}
          />
        ))}
      </div>

      {view.length === 0 ? (
        <div className="rounded-2xl border border-white/5 bg-surface-container-low p-10 text-center text-on-surface-variant">
          No games in this window. Try a wider date range.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Games" value={d.rec.n.toLocaleString()} note={`${d.rec.w}W · ${d.rec.d}D · ${d.rec.l}L`} />
            <Stat label="Score" value={pct(scorePct(d.rec))} note="Points per game, draws count half" />
            <Stat
              label="Current streak"
              value={streakText}
              note={`Longest win run: ${d.streak.longestWin}`}
            />
            {d.best ? (
              <Stat
                label="Best win"
                value={d.best.oppRating}
                note={
                  <a href={d.best.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                    vs {d.best.opp} · {day(d.best.end)} ↗
                  </a>
                }
              />
            ) : (
              <Stat label="Avg. game length" value={Math.round(d.len)} note="moves" />
            )}
          </div>

          {d.series.length > 0 && (
            <Card
              title="Rating over time"
              sub="Rated games only, one point per day."
              aside={d.series.length > 1 ? <Legend items={d.series.map((s) => ({ label: s.label, color: s.color }))} /> : undefined}
            >
              <RatingChart series={d.series} />
              <TableToggle>
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="sticky top-0 bg-surface-container-low text-on-surface/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Time control</th>
                      <th className="px-3 py-2 text-right font-medium">Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.series
                      .flatMap((s) => s.points.map((p) => ({ ...p, label: s.label })))
                      .sort((a, b) => b.t - a.t)
                      .map((p) => (
                        <tr key={`${p.label}${p.t}`} className="border-t border-white/5">
                          <td className="px-3 py-1.5">{day(p.t)}</td>
                          <td className="px-3 py-1.5">{p.label}</td>
                          <td className="px-3 py-1.5 text-right">{p.rating}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </TableToggle>
            </Card>
          )}

          <Card
            title="Games per month"
            sub={monthMode === 'games' ? 'Hover a month for exact counts by time control.' : 'How many different days I sat down to play.'}
            aside={
              <Segmented
                label="Count"
                value={monthMode}
                onChange={setMonthMode}
                options={[
                  { key: 'games', label: 'Games' },
                  { key: 'days', label: 'Days played' },
                ]}
              />
            }
          >
            {monthMode === 'games' && (
              <div className="mb-3">
                <Legend items={ACTIVITY_LEGEND.filter((t) => d.months.some((m) => m.byTc[t.key] > 0)).map((t) => ({ label: t.label, color: C[t.key] }))} />
              </div>
            )}
            <ActivityColumns rows={d.months} mode={monthMode} />
            <TableToggle>
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="sticky top-0 bg-surface-container-low text-on-surface/50">
                  <tr>
                    {['Month', 'Bullet', 'Blitz', 'Rapid', 'Daily', 'Total', 'Days played'].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...d.months].reverse().filter((m) => m.games).map((m) => (
                    <tr key={m.month} className="border-t border-white/5">
                      <td className="px-3 py-1.5">{m.month}</td>
                      <td className="px-3 py-1.5">{m.byTc.bullet}</td>
                      <td className="px-3 py-1.5">{m.byTc.blitz}</td>
                      <td className="px-3 py-1.5">{m.byTc.rapid}</td>
                      <td className="px-3 py-1.5">{m.byTc.daily}</td>
                      <td className="px-3 py-1.5">{m.games}</td>
                      <td className="px-3 py-1.5">{m.days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableToggle>
          </Card>

          <Card
            title="Every day I played"
            sub={`${yearStats.days} days played and ${yearStats.games} games in ${shownYear}. Lighter squares mean more games.`}
            aside={
              <div className="flex items-center gap-4">
                <HeatLegend />
                <select
                  aria-label="Year"
                  value={shownYear}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="rounded-full border border-white/10 bg-surface-container-lowest/60 px-3 py-1.5 text-xs font-semibold text-on-surface"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            }
          >
            <CalendarHeat year={shownYear} counts={d.daily} />
          </Card>

          <Card
            title="When I play: day of week by hour"
            sub={busiest ? `Busiest slot: ${FULL_DAYS[busiest.d]}s, ${hourLabel(busiest.h)}–${hourLabel((busiest.h + 1) % 24)}, with ${busiest.n} games. Times are in your time zone, by when each game ended.` : undefined}
            aside={<HeatLegend />}
          >
            <WeekHourHeat grid={d.grid} />
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="White vs. black" sub="Score with each color.">
              <WdlRows
                labelWidth="w-14"
                rows={[
                  { key: 'White', label: 'White', rec: d.colors.white },
                  { key: 'Black', label: 'Black', rec: d.colors.black },
                ]}
              />
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/5 pt-5 text-sm">
                <div>
                  <dt className="text-on-surface/50 text-xs">Avg. game length</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{Math.round(d.len)} moves</dd>
                </div>
                <div>
                  <dt className="text-on-surface/50 text-xs">Avg. accuracy</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {d.acc ? `${d.acc.avg.toFixed(1)}%` : '—'}
                    {d.acc && <span className="ml-1 text-xs font-normal text-on-surface/50">({d.acc.n} reviewed)</span>}
                  </dd>
                </div>
              </dl>
            </Card>
            <Card title="How I win" sub={`${d.rec.w} wins`}>
              <CountBars color={C.win} total={d.rec.w} items={d.ends.win.slice(0, 5).map((c) => ({ label: howLabel(c.key), n: c.n }))} />
            </Card>
            <Card title="How I lose" sub={`${d.rec.l} losses${d.rec.d ? `, plus ${d.rec.d} draws` : ''}`}>
              <CountBars color={C.loss} total={d.rec.l} items={d.ends.loss.slice(0, 5).map((c) => ({ label: howLabel(c.key), n: c.n }))} />
            </Card>
          </div>

          <Card title="Openings" sub="Most-played opening families, by color. Score in bold, games in brackets." aside={<Legend items={WDL_LEGEND} />}>
            <div className="grid gap-8 md:grid-cols-2">
              {(['white', 'black'] as const).map((col) => (
                <div key={col}>
                  <h3 className="mb-4 font-label text-xs uppercase tracking-luxe text-on-surface/50">As {col}</h3>
                  {d[col].length ? (
                    <WdlRows labelWidth="w-40" rows={d[col].map((o) => ({ key: `${col}-${o.family}`, label: <span title={o.family}>{o.family}</span>, rec: o.rec }))} />
                  ) : (
                    <p className="text-sm text-on-surface/50">Not enough games yet.</p>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title="When I play best" sub="Score by time of day and day of week, in your time zone.">
              <WdlRows rows={d.tod.map((b) => ({ key: b.label, label: b.label, rec: b.rec }))} />
              <div className="my-5 border-t border-white/5" />
              <WdlRows rows={d.wd.map((b) => ({ key: b.label, label: b.label, rec: b.rec }))} />
            </Card>
            <Card title="Punching up" sub="Score by how the opponent was rated compared to me.">
              <WdlRows labelWidth="w-32" rows={d.gap.map((b) => ({ key: b.label, label: b.label, rec: b.rec }))} />
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card title="Rivals" sub="Opponents I've played three or more times." className="lg:col-span-2">
              {d.rivals.length ? (
                <WdlRows
                  rows={d.rivals.map((r) => ({
                    key: r.opp,
                    label: (
                      <a href={`https://www.chess.com/member/${r.opp}`} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                        {r.opp}
                      </a>
                    ),
                    rec: r.rec,
                  }))}
                />
              ) : (
                <p className="text-sm text-on-surface/50">No repeat opponents in this window.</p>
              )}
            </Card>
            <Card title="Recent games" className="lg:col-span-3">
              <ul className="divide-y divide-white/5">
                {d.recent.map((g) => (
                  <li key={g.url}>
                    <a href={g.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 py-2.5 text-sm">
                      <ResultPill g={g} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-on-surface group-hover:text-primary">
                          vs {g.opp} <span className="text-on-surface/50">({g.oppRating})</span>
                        </span>
                        <span className="block truncate text-xs text-on-surface/50">
                          {g.family !== 'Unknown' ? g.family : 'Unknown opening'} · {howLabel(g.how)} · {g.moves} moves
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-on-surface/50">
                        {TC_LABEL[g.tc]}
                        <br />
                        {day(g.end)}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}

      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/5 bg-primary-container/40 p-6 md:flex-row md:items-center">
        <div>
          <h2 className="font-headline text-xl">Think you can do better?</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            A bot trained on these exact games plays my openings at my strength. Longest win run on record: {d.allStreak.longestWin}.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/play/play-me-chess" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary">
            Play The Eldrick →
          </Link>
          <Link href="/play/blunder-of-the-day" className="rounded-full border border-primary/30 px-5 py-2.5 text-sm font-semibold text-primary">
            Fix my blunders →
          </Link>
        </div>
      </div>
    </div>
  );
}
