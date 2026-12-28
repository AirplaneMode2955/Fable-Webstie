"use client";

import { useEffect, useRef, useState } from "react";

const H = 220, L = 34, R = 14, T = 14, B = 30;

// Both scores after every hand. Touch, hover or use the arrow keys to read a hand.
export default function CribRace({ rows }) {
  const box = useRef(null);
  const [w, setW] = useState(340);
  const [on, setOn] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const pts = [[0, 0], ...rows.map((r) => r.scores)];
  const n = pts.length - 1;
  const x = (i) => L + (i / n) * (w - L - R);
  const y = (v) => T + (1 - v / 121) * (H - T - B);
  const every = Math.ceil(n / 7);
  const pick = (e) => {
    const r = box.current.getBoundingClientRect();
    setOn(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left - L) / (w - L - R)) * n))));
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); setOn((v) => Math.max(0, Math.min(n, (v ?? (d > 0 ? -1 : n + 1)) + d))); }
  };
  return (
    <div className="crace">
      <div className="ckey"><span className="k0">You</span><span className="k1">Computer</span></div>
      <div ref={box} className="crace-box" tabIndex={0} role="img" aria-label={`Score after each hand. You finished on ${pts[n][0]}, the computer on ${pts[n][1]}. Every hand is listed in the table below.`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setOn(null)} onKeyDown={key} onBlur={() => setOn(null)}>
        <svg width={w} height={H} aria-hidden="true">
          {[0, 30, 60, 90, 121].map((v) => <g key={v}><line className="cgrid" x1={L} x2={w - R} y1={y(v)} y2={y(v)} /><text x={L - 7} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
          {pts.map((_, i) => (i && (i === 1 || i % every === 0) ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{i}</text> : null))}
          {on != null && <line className="chair" x1={x(on)} x2={x(on)} y1={T} y2={H - B} />}
          {[1, 0].map((s) => <polyline key={s} className={"cl" + s} points={pts.map((p, i) => `${x(i)},${y(p[s])}`).join(" ")} />)}
          {[1, 0].map((s) => <circle key={s} className={"cd" + s} r="5" cx={x(on ?? n)} cy={y(pts[on ?? n][s])} />)}
        </svg>
        {on != null && (
          <div className="ctip" style={x(on) < w / 2 ? { left: x(on) + 12 } : { right: w - x(on) + 12 }}>
            <span>{on ? `After hand ${on}` : "Start"}</span>
            <span className="k0"><b>{pts[on][0]}</b> You</span><span className="k1"><b>{pts[on][1]}</b> Computer</span>
          </div>
        )}
      </div>
      <p className="gsub center">Hand number</p>
    </div>
  );
}
