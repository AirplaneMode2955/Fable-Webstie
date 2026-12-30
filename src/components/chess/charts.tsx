'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityMonth, Record3 } from '@/lib/chessStats/stats';
import type { TimeClass } from '@/lib/chessStats/parse';
import { scorePct } from '@/lib/chessStats/stats';

/**
 * Chart colors, validated for CVD separation and 3:1 contrast on the site's
 * dark card surface (#1b231b). Wins/losses are a diverging pair with a neutral
 * gray for draws; time classes take categorical slots in fixed order.
 */
export const C = {
  win: '#338ced',
  draw: '#6b716a',
  loss: '#eb6263',
  rapid: '#338ced',
  blitz: '#e76624',
  bullet: '#00a888',
  daily: '#d28e05',
  grid: 'rgba(231,233,228,0.08)',
  axis: 'rgba(231,233,228,0.45)',
  surface: '#1b231b',
} as const;

export const pct = (x: number) => `${Math.round(x)}%`;
const fmtDate = (t: number, opts: Intl.DateTimeFormatOptions) => new Date(t * 1000).toLocaleDateString('en-US', opts);

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: React.ReactNode }) {
  // Flip to the left of the pointer near the right edge so it never clips.
  const left = x > width - 190 ? x - 12 : x + 12;
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 rounded-lg border border-white/10 bg-surface-container-lowest/95 px-3 py-2 text-xs text-on-surface shadow-soft backdrop-blur"
      style={{ left, top: y, transform: `translate(${x > width - 190 ? '-100%' : '0'}, -50%)`, minWidth: 140 }}
    >
      {children}
    </div>
  );
}

export function Swatch({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} aria-hidden />;
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <Swatch color={i.color} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export const WDL_LEGEND = [
  { label: 'Win', color: C.win },
  { label: 'Draw', color: C.draw },
  { label: 'Loss', color: C.loss },
];

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = Math.max(1, max - min);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

// ── Rating line chart ──────────────────────────────────────────

export type Series = { key: string; label: string; color: string; points: { t: number; rating: number }[] };

export function RatingChart({ series, height = 280 }: { series: Series[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const pad = { top: 16, right: series.length > 1 ? 64 : 20, bottom: 28, left: 44 };

  const all = series.flatMap((s) => s.points);
  const t0 = Math.min(...all.map((p) => p.t));
  const t1 = Math.max(...all.map((p) => p.t));
  const r0 = Math.min(...all.map((p) => p.rating));
  const r1 = Math.max(...all.map((p) => p.rating));
  const yLo = Math.floor((r0 - 25) / 50) * 50;
  const yHi = Math.ceil((r1 + 25) / 50) * 50;
  const iw = Math.max(1, width - pad.left - pad.right);
  const ih = height - pad.top - pad.bottom;
  const x = (t: number) => pad.left + (t1 === t0 ? iw / 2 : ((t - t0) / (t1 - t0)) * iw);
  const y = (r: number) => pad.top + ih - ((r - yLo) / (yHi - yLo)) * ih;

  const yTicks = niceTicks(yLo, yHi, 4);
  const xTicks = useMemo(() => {
    const n = Math.max(2, Math.min(6, Math.floor(iw / 110)));
    return Array.from({ length: n }, (_, i) => t0 + ((t1 - t0) * i) / (n - 1));
  }, [iw, t0, t1]);
  const spanDays = (t1 - t0) / 86400;

  const valueAt = (s: Series, t: number) => {
    let v: { t: number; rating: number } | undefined;
    for (const p of s.points) {
      if (p.t <= t) v = p;
      else break;
    }
    return v;
  };

  // Keep end labels from colliding: push them apart vertically.
  const ends = series
    .map((s) => ({ s, y: y(s.points[s.points.length - 1].rating) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && all.length > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Rating over time: ${series
            .map((s) => `${s.label} ${s.points[0].rating} to ${s.points[s.points.length - 1].rating}`)
            .join('; ')}`}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const px = Math.min(Math.max(e.clientX - box.left, pad.left), pad.left + iw);
            setHover({ x: px, t: t0 + ((px - pad.left) / iw) * (t1 - t0) });
          }}
          onPointerLeave={() => setHover(null)}
          className="touch-pan-y"
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={pad.left + iw} y1={y(v)} y2={y(v)} stroke={C.grid} />
              <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={C.axis}>
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={height - 8} textAnchor="middle" fontSize={11} fill={C.axis}>
              {fmtDate(t, spanDays > 400 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' })}
            </text>
          ))}
          {series.map((s) => (
            <path
              key={s.key}
              d={s.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.rating).toFixed(1)}`).join('')}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {series.length > 1 &&
            ends.map(({ s, y: ly }) => (
              <text key={s.key} x={pad.left + iw + 8} y={ly} dy="0.32em" fontSize={11} fill="#c7ccc3">
                {s.label}
              </text>
            ))}
          {hover && (
            <g>
              <line x1={hover.x} x2={hover.x} y1={pad.top} y2={pad.top + ih} stroke={C.axis} strokeDasharray="3 3" />
              {series.map((s) => {
                const v = valueAt(s, hover.t);
                return v ? (
                  <circle key={s.key} cx={x(v.t)} cy={y(v.rating)} r={4.5} fill={s.color} stroke={C.surface} strokeWidth={2} />
                ) : null;
              })}
            </g>
          )}
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} y={pad.top + ih / 2} width={width}>
          <div className="mb-1 text-on-surface-variant">{fmtDate(hover.t, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
          {series.map((s) => {
            const v = valueAt(s, hover.t);
            return (
              <div key={s.key} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5">
                  <Swatch color={s.color} />
                  {s.label}
                </span>
                <span className="font-semibold tabular-nums">{v ? v.rating : '—'}</span>
              </div>
            );
          })}
        </Tooltip>
      )}
    </div>
  );
}

// ── Monthly activity columns ───────────────────────────────────

const TC_STACK: { key: TimeClass; label: string }[] = [
  { key: 'bullet', label: 'Bullet' },
  { key: 'blitz', label: 'Blitz' },
  { key: 'rapid', label: 'Rapid' },
  { key: 'daily', label: 'Daily' },
];

const monthLabel = (m: string, long = false) => {
  const [yy, mm] = m.split('-').map(Number);
  return new Date(Date.UTC(yy, mm - 1, 15)).toLocaleDateString('en-US', {
    month: 'short',
    year: long ? 'numeric' : '2-digit',
    timeZone: 'UTC',
  });
};

/**
 * Games per month stacked by time control, or distinct days played per month
 * as a single series. Year labels sit under each January.
 */
export function ActivityColumns({ rows, mode, height = 220 }: { rows: ActivityMonth[]; mode: 'games' | 'days'; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 10, right: 8, bottom: 24, left: 36 };
  const iw = Math.max(1, width - pad.left - pad.right);
  const ih = height - pad.top - pad.bottom;
  const val = (r: ActivityMonth) => (mode === 'games' ? r.games : r.days);
  const max = Math.max(1, ...rows.map(val));
  const ticks = niceTicks(0, max, 3);
  const slot = iw / Math.max(1, rows.length);
  const bw = Math.max(1, Math.min(18, slot - 2));
  const y = (v: number) => pad.top + ih - (v / max) * ih;
  const yearTicks = rows.length > 18;
  const labelEvery = Math.ceil(rows.length / Math.max(1, Math.floor(iw / 64)));
  const present = TC_STACK.filter((t) => rows.some((r) => r.byTc[t.key] > 0));

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={mode === 'games' ? 'Games per month by time control' : 'Days played per month'}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={pad.left + iw} y1={y(v)} y2={y(v)} stroke={C.grid} />
              <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={C.axis}>
                {v}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const cx = pad.left + slot * i + slot / 2;
            const segs: [number, string][] =
              mode === 'games' ? present.map((t) => [r.byTc[t.key], C[t.key]]) : [[r.days, C.win]];
            let base = 0;
            const showLabel = yearTicks ? r.month.endsWith('-01') : i % labelEvery === 0;
            return (
              <g key={r.month} opacity={hover === null || hover === i ? 1 : 0.45} onPointerEnter={() => setHover(i)}>
                <rect x={pad.left + slot * i} y={pad.top} width={slot} height={ih} fill="transparent" />
                {segs.map(([v, color], j) => {
                  if (!v) return null;
                  const top = y(base + v);
                  const h = y(base) - top;
                  base += v;
                  return (
                    <rect key={j} x={cx - bw / 2} y={top + 1} width={bw} height={Math.max(0.5, h - 2)} rx={Math.min(2, bw / 4)} fill={color} />
                  );
                })}
                {showLabel && (
                  <text x={cx} y={height - 6} textAnchor={yearTicks ? 'start' : 'middle'} fontSize={11} fill={C.axis}>
                    {yearTicks ? r.month.slice(0, 4) : monthLabel(r.month)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && rows[hover] && (
        <Tooltip x={pad.left + slot * hover + slot / 2} y={height / 2} width={width}>
          <div className="mb-1 text-on-surface-variant">{monthLabel(rows[hover].month, true)}</div>
          {mode === 'games' ? (
            <>
              {present.map((t) => (
                <div key={t.key} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5">
                    <Swatch color={C[t.key]} />
                    {t.label}
                  </span>
                  <span className="font-semibold tabular-nums">{rows[hover].byTc[t.key]}</span>
                </div>
              ))}
              <div className="mt-1 flex justify-between border-t border-white/10 pt-1">
                <span>Total</span>
                <span className="font-semibold tabular-nums">{rows[hover].games}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between gap-4">
              <span>Days played</span>
              <span className="font-semibold tabular-nums">{rows[hover].days}</span>
            </div>
          )}
        </Tooltip>
      )}
    </div>
  );
}

export const ACTIVITY_LEGEND = TC_STACK;

// ── Sequential heat color ──────────────────────────────────────

const LO = [0x2a, 0x3a, 0x2a];
const HI = [0xdb, 0xea, 0xd6];
/** One hue (the site's sage), dark → light as counts rise. A gentle power curve so a few huge days don't wash out the rest. */
export function heat(n: number, max: number): string {
  if (!n) return 'rgba(231,233,228,0.05)';
  const t = 0.06 + 0.94 * Math.pow(n / Math.max(1, max), 0.75);
  const c = LO.map((lo, i) => Math.round(lo + (HI[i] - lo) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function HeatLegend() {
  return (
    <div className="flex items-center gap-1.5 text-xs text-on-surface/70" aria-hidden>
      Fewer
      {[0, 1, 3, 6, 10].map((n) => (
        <span key={n} className="h-3 w-3 rounded-[3px]" style={{ background: heat(n, 10) }} />
      ))}
      More
    </div>
  );
}

// ── Calendar heatmap ───────────────────────────────────────────

/** A GitHub-style year: one column per week, Monday at the top. */
export function CalendarHeat({ year, counts }: { year: number; counts: Map<string, number> }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ x: number; y: number; key: string; n: number } | null>(null);
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const lead = (jan1.getUTCDay() + 6) % 7; // Monday-first offset
  const daysInYear = (Date.UTC(year + 1, 0, 1) - jan1.getTime()) / 86400000;
  const weeks = Math.ceil((lead + daysInYear) / 7);
  const left = 30;
  const top = 18;
  const gap = 2;
  const cell = Math.max(6, Math.min(16, (width - left) / weeks - gap));
  const step = cell + gap;
  const h = top + 7 * step;

  const cells: { key: string; n: number; x: number; y: number }[] = [];
  const monthsAt: { label: string; x: number }[] = [];
  let max = 0;
  for (let d = 0; d < daysInYear; d++) {
    const date = new Date(jan1.getTime() + d * 86400000);
    const key = date.toISOString().slice(0, 10);
    const idx = lead + d;
    const n = counts.get(key) ?? 0;
    max = Math.max(max, n);
    const x = left + Math.floor(idx / 7) * step;
    cells.push({ key, n, x, y: top + (idx % 7) * step });
    if (date.getUTCDate() === 1) monthsAt.push({ label: date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), x });
  }

  return (
    <div ref={ref} tabIndex={0} role="region" aria-label="Scrollable chart" className="relative w-full overflow-x-auto" style={{ height: h + 4 }}>
      {width > 0 && (
        <svg width={left + weeks * step} height={h} role="img" aria-label={`Games played each day of ${year}`} onPointerLeave={() => setHover(null)}>
          {monthsAt.map((m) => (
            <text key={m.label} x={m.x} y={11} fontSize={11} fill={C.axis}>
              {m.label}
            </text>
          ))}
          {[
            ['Mon', 0],
            ['Wed', 2],
            ['Fri', 4],
          ].map(([l, r]) => (
            <text key={l} x={0} y={top + Number(r) * step + cell / 2} dy="0.32em" fontSize={10} fill={C.axis}>
              {l}
            </text>
          ))}
          {cells.map((c) => (
            <rect
              key={c.key}
              x={c.x}
              y={c.y}
              width={cell}
              height={cell}
              rx={Math.min(3, cell / 4)}
              fill={heat(c.n, max)}
              stroke={hover?.key === c.key ? '#e7e9e4' : 'none'}
              onPointerEnter={() => setHover({ x: c.x + cell / 2, y: c.y, key: c.key, n: c.n })}
            />
          ))}
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} y={hover.y} width={width}>
          <div className="text-on-surface-variant">
            {new Date(hover.key + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}
          </div>
          <div className="font-semibold tabular-nums">
            {hover.n} {hover.n === 1 ? 'game' : 'games'}
          </div>
        </Tooltip>
      )}
    </div>
  );
}

// ── Day-of-week × hour heatmap ─────────────────────────────────

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);

export function WeekHourHeat({ grid }: { grid: number[][] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const left = 36;
  const bottom = 20;
  const gap = 2;
  const cw = Math.max(8, (width - left) / 24 - gap);
  const ch = Math.max(18, Math.min(30, cw * 0.8));
  const height = 7 * (ch + gap) + bottom;
  const max = Math.max(1, ...grid.flat());

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Games by day of week and hour" onPointerLeave={() => setHover(null)}>
          {WEEKDAYS.map((d, r) => (
            <text key={d} x={0} y={r * (ch + gap) + ch / 2} dy="0.32em" fontSize={11} fill={C.axis}>
              {d}
            </text>
          ))}
          {grid.map((row, r) =>
            row.map((n, h) => (
              <rect
                key={`${r}-${h}`}
                x={left + h * (cw + gap)}
                y={r * (ch + gap)}
                width={cw}
                height={ch}
                rx={3}
                fill={heat(n, max)}
                stroke={hover?.d === r && hover.h === h ? '#e7e9e4' : 'none'}
                onPointerEnter={() => setHover({ d: r, h })}
              />
            )),
          )}
          {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
            <text key={h} x={left + h * (cw + gap)} y={height - 5} fontSize={11} fill={C.axis}>
              {hourLabel(h)}
            </text>
          ))}
        </svg>
      )}
      {hover && (
        <Tooltip x={left + hover.h * (cw + gap) + cw / 2} y={hover.d * (ch + gap) + ch / 2} width={width}>
          <div className="text-on-surface-variant">
            {WEEKDAYS[hover.d]}, {hourLabel(hover.h)}–{hourLabel((hover.h + 1) % 24)}
          </div>
          <div className="font-semibold tabular-nums">
            {grid[hover.d][hover.h]} {grid[hover.d][hover.h] === 1 ? 'game' : 'games'}
          </div>
        </Tooltip>
      )}
    </div>
  );
}

function WdlLines({ rec }: { rec: Record3 }) {
  return (
    <>
      {(
        [
          ['Wins', rec.w, C.win],
          ['Draws', rec.d, C.draw],
          ['Losses', rec.l, C.loss],
        ] as const
      ).map(([l, v, c]) => (
        <div key={l} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <Swatch color={c} />
            {l}
          </span>
          <span className="font-semibold tabular-nums">{v}</span>
        </div>
      ))}
      <div className="mt-1 border-t border-white/10 pt-1 text-on-surface-variant">
        {rec.n} games · {pct(scorePct(rec))} score
      </div>
    </>
  );
}

// ── Horizontal W/D/L bar (rows) ────────────────────────────────

/** A 100%-stacked win/draw/loss bar with 2px gaps and a hover breakdown. */
export function WdlBar({ rec, label }: { rec: Record3; label: string }) {
  const [tip, setTip] = useState<{ x: number; y: number; w: number } | null>(null);
  const parts = [
    { v: rec.w, c: C.win },
    { v: rec.d, c: C.draw },
    { v: rec.l, c: C.loss },
  ].filter((p) => p.v > 0);
  return (
    <div
      className="relative flex h-3 w-full gap-[2px]"
      role="img"
      aria-label={`${label}: ${rec.w} wins, ${rec.d} draws, ${rec.l} losses`}
      onPointerMove={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        setTip({ x: e.clientX - b.left, y: 6, w: b.width });
      }}
      onPointerLeave={() => setTip(null)}
    >
      {rec.n === 0 ? (
        <div className="h-full w-full rounded-sm bg-white/5" />
      ) : (
        parts.map((p, i) => (
          <div
            key={i}
            className="h-full first:rounded-l-[4px] last:rounded-r-[4px]"
            style={{ flexGrow: p.v, flexBasis: 0, background: p.c, minWidth: 2 }}
          />
        ))
      )}
      {tip && rec.n > 0 && (
        <Tooltip x={tip.x} y={tip.y - 34} width={tip.w}>
          <div className="mb-1 text-on-surface-variant">{label}</div>
          <WdlLines rec={rec} />
        </Tooltip>
      )}
    </div>
  );
}

/** Label · W/D/L bar · score% (n). The workhorse for every "score by X" breakdown. */
export function WdlRows({ rows, labelWidth = 'w-28' }: { rows: { label: React.ReactNode; key: string; rec: Record3 }[]; labelWidth?: string }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3 text-sm">
          <span className={`${labelWidth} shrink-0 truncate text-on-surface-variant`}>{r.label}</span>
          <div className="min-w-0 flex-1">
            <WdlBar rec={r.rec} label={r.key} />
          </div>
          <span className="w-[5.5rem] shrink-0 text-right tabular-nums">
            {r.rec.n ? (
              <>
                <span className="font-semibold text-on-surface">{pct(scorePct(r.rec))}</span>{' '}
                <span className="text-on-surface/70 text-xs">({r.rec.n})</span>
              </>
            ) : (
              <span className="text-on-surface/70">—</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Simple count bars ──────────────────────────────────────────

export function CountBars({ items, color, total }: { items: { label: string; n: number }[]; color: string; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-3 text-sm" title={`${i.label}: ${i.n} of ${total}`}>
          <span className="w-28 shrink-0 truncate text-on-surface-variant">{i.label}</span>
          <div className="h-3 min-w-0 flex-1">
            <div className="h-full rounded-r-[4px]" style={{ width: `${(i.n / max) * 100}%`, background: color, minWidth: 2 }} />
          </div>
          <span className="w-[5.5rem] shrink-0 text-right tabular-nums">
            <span className="font-semibold">{i.n}</span>{' '}
            <span className="text-on-surface/70 text-xs">({pct(total ? (i.n / total) * 100 : 0)})</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
