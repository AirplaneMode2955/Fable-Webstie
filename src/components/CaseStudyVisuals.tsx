import type { CaseStudy, ColumnChartData, SplitChartData } from '@/lib/caseStudies';

const n = (v: number) => v.toLocaleString('en-US');
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}K` : String(v));
// Slots 1 and 2 of the chess charts' palette, already checked for color-blind readers on this surface.
const PARTS = ['#338ced', '#e76624'];

const tip =
  'pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-white/10 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100';

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-6 text-sm text-on-surface-variant">
      <summary className="font-label text-xs uppercase tracking-luxe text-outline">See the numbers</summary>
      <table className="mt-4 w-full text-left tabular-nums">
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col" className="py-1.5 pr-4 font-normal text-outline">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t border-white/[0.06]">
              {r.map((c, i) => <td key={i} className="py-1.5 pr-4">{typeof c === 'number' ? n(c) : c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Columns({ chart }: { chart: ColumnChartData }) {
  const max = Math.max(...chart.points.map((p) => p.value));
  const last = chart.points.length - 1;
  return (
    <>
      <div className="flex h-56 gap-2 border-b border-white/15 pt-6 md:gap-4">
        {chart.points.map((p, i) => (
          <div key={p.label} tabIndex={0} role="img" aria-label={`${p.label}: ${n(p.value)} ${chart.unit}`} className="group relative flex h-full flex-1 flex-col items-center justify-end outline-none">
            <span className={`${tip} -top-10 ${i > last / 2 ? 'right-0' : 'left-0'}`}>{p.label}: {n(p.value)} {chart.unit}</span>
            {(i === 0 || i === last) && <span className="mb-1.5 text-xs tabular-nums text-on-surface">{short(p.value)}</span>}
            <span className="w-full max-w-10 rounded-t bg-accent transition-colors group-hover:bg-primary group-focus-visible:bg-primary" style={{ height: `${(p.value / max) * 88}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 md:gap-4" aria-hidden="true">
        {chart.points.map((p) => <span key={p.label} className="flex-1 text-center text-xs text-outline">{p.label}</span>)}
      </div>
      <DataTable head={['Month', chart.unit]} rows={chart.points.map((p) => [p.label, p.value])} />
    </>
  );
}

function Split({ chart }: { chart: SplitChartData }) {
  const total = (v: number[]) => v[0] + v[1];
  const max = Math.max(...chart.rows.map((r) => total(r.values)));
  return (
    <>
      <ul className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-on-surface-variant">
        {chart.parts.map((p, i) => (
          <li key={p} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PARTS[i] }} aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      <div className="space-y-6">
        {chart.rows.map((r) => (
          <div key={r.label}>
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-sm text-on-surface-variant">
              <span className="text-on-surface">{r.label}</span>
              {r.values.map((v, i) => <span key={i}>{chart.parts[i]} {short(v)}</span>)}
            </p>
            <div className="flex h-7 gap-0.5" style={{ width: `${(total(r.values) / max) * 100}%` }}>
              {r.values.map((v, i) => (
                <div
                  key={i}
                  tabIndex={0}
                  role="img"
                  aria-label={`${r.label}, ${chart.parts[i]}: ${n(v)} ${chart.unit}`}
                  className={`group relative outline-none ring-primary focus-visible:ring-2 ${i === 1 ? 'rounded-r' : ''}`}
                  style={{ flex: `${v} 0 3px`, background: PARTS[i] }}
                >
                  <span className={`${tip} top-full mt-1 left-0`}>{chart.parts[i]}: {n(v)} {chart.unit}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <DataTable head={['Year', ...chart.parts, 'Total']} rows={chart.rows.map((r) => [r.label, ...r.values, total(r.values)])} />
    </>
  );
}

export function CaseStudyChart({ chart }: { chart: NonNullable<CaseStudy['chart']> }) {
  return (
    <figure className="rounded-[1.25rem] border border-white/[0.08] bg-surface-container-low p-6 md:p-8">
      <figcaption className="mb-6">
        <h2 className="font-headline text-2xl italic text-primary">{chart.title}</h2>
        <p className="mt-1 text-xs text-outline">{chart.source}</p>
      </figcaption>
      {chart.kind === 'columns' ? <Columns chart={chart} /> : <Split chart={chart} />}
    </figure>
  );
}

export function CaseStudyFlow({ flow }: { flow: NonNullable<CaseStudy['flow']> }) {
  return (
    <>
      <h2 className="mb-6 font-headline text-3xl italic text-primary">{flow.heading}</h2>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        {flow.steps.map((s) => (
          <li key={s.title} className="rounded-[1rem] border border-white/[0.08] bg-surface-container-low p-5">
            <p className="mb-1 font-headline text-xl italic text-primary">{s.title}</p>
            <p className="text-sm leading-relaxed text-on-surface-variant">{s.text}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
