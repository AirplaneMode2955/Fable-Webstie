'use client';

import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Chess, type Square } from 'chess.js';
import { legalTargets, sideToMove } from '@/lib/blunder/game';

const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

export type Arrow = { move: string; tone: 'good' | 'bad' };

type Props = {
  fen: string;
  flipped: boolean;
  disabled: boolean;
  /** Square to ring as the hint. */
  hint?: string;
  flash?: { squares: string[]; tone: 'good' | 'bad' } | null;
  arrows?: Arrow[];
  onMove: (from: string, to: string) => void;
};

/** Click-click, drag, or arrow keys + Enter. */
export default function Board({ fen, flipped, disabled, hint, flash, arrows = [], onMove }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState(flipped ? 'e7' : 'e2');
  const [drag, setDrag] = useState<{ from: string; dx: number; dy: number; x0: number; y0: number; wasSel: boolean } | null>(null);
  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = sideToMove(fen);
  const active = disabled ? null : sel;
  const targets = useMemo(() => (active ? legalTargets(fen, active) : []), [fen, active]);

  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? '12345678' : '87654321';
  const mine = (sq: string) => chess.get(sq as Square)?.color === turn;

  function commit(from: string, to: string) {
    setSel(null);
    if (legalTargets(fen, from).includes(to)) onMove(from, to);
  }

  function pick(sq: string) {
    if (disabled) return;
    if (active && targets.includes(sq)) commit(active, sq);
    else setSel(mine(sq) && sq !== active ? sq : null);
  }

  function squareAt(x: number, y: number): string | null {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return null;
    const c = Math.floor(((x - r.left) / r.width) * 8);
    const w = Math.floor(((y - r.top) / r.height) * 8);
    return c < 0 || c > 7 || w < 0 || w > 7 ? null : files[c] + ranks[w];
  }

  function onDown(e: PointerEvent) {
    if (disabled || e.button !== 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    setFocus(sq);
    if (!mine(sq)) return pick(sq);
    wrap.current?.setPointerCapture(e.pointerId);
    setDrag({ from: sq, dx: 0, dy: 0, x0: e.clientX, y0: e.clientY, wasSel: active === sq });
    setSel(sq);
  }
  function onPointerMove(e: PointerEvent) {
    if (drag) setDrag({ ...drag, dx: e.clientX - drag.x0, dy: e.clientY - drag.y0 });
  }
  function onUp(e: PointerEvent) {
    if (!drag) return;
    setDrag(null);
    const to = squareAt(e.clientX, e.clientY);
    if (to === drag.from) {
      if (drag.wasSel) setSel(null);
    } else if (to) commit(drag.from, to);
  }

  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) {
      e.preventDefault();
      const c = Math.min(7, Math.max(0, files.indexOf(focus[0]) + step[0]));
      const r = Math.min(7, Math.max(0, ranks.indexOf(focus[1]) + step[1]));
      const next = files[c] + ranks[r];
      setFocus(next);
      wrap.current?.querySelector<HTMLElement>(`[data-sq="${next}"]`)?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(focus);
    } else if (e.key === 'Escape') setSel(null);
  }

  const center = (sq: string) => [files.indexOf(sq[0]) + 0.5, ranks.indexOf(sq[1]) + 0.5];

  return (
    <div className="rounded-lg bg-[#2f1e12] p-2 shadow-premium md:p-3">
      <div
        ref={wrap}
        role="group"
        aria-label={`Chess board, ${turn === 'w' ? 'White' : 'Black'} to move`}
        className={`relative grid aspect-square select-none grid-cols-8 [container-type:inline-size] ${disabled ? '' : 'touch-none'}`}
        onPointerDown={onDown}
        onPointerMove={onPointerMove}
        onPointerUp={onUp}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={onKey}
      >
        {[...ranks].map((r, y) =>
          [...files].map((f, x) => {
            const sq = f + r;
            const p = chess.get(sq as Square);
            const dark = (x + y) % 2 === 1;
            const isTarget = targets.includes(sq);
            const lit = flash?.squares.includes(sq);
            const dragging = drag?.from === sq && (drag.dx || drag.dy);
            return (
              <button
                key={sq}
                type="button"
                data-sq={sq}
                tabIndex={focus === sq ? 0 : -1}
                aria-label={`${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAME[p.type]}` : ''}${isTarget ? ', legal move' : ''}${hint === sq ? ', hint' : ''}`}
                aria-pressed={active === sq}
                className="relative flex aspect-square min-w-0 items-center justify-center outline-none focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary-fixed"
                style={{
                  background: lit
                    ? flash?.tone === 'good' ? '#6fae73' : '#c9604c'
                    : active === sq ? '#d9ad62' : dark ? '#4a3121' : '#c07a4c',
                  cursor: !disabled && (isTarget || p?.color === turn) ? 'pointer' : 'default',
                }}
              >
                {hint === sq && <span className="absolute inset-[5%] rounded-full border-4 border-[#f2c879]" />}
                {y === 7 && <span aria-hidden className="absolute bottom-0 right-[6%] text-[2.6cqw] font-semibold text-[#f0dcb8]/75">{f}</span>}
                {x === 0 && <span aria-hidden className="absolute left-[6%] top-0 text-[2.6cqw] font-semibold text-[#f0dcb8]/75">{r}</span>}
                {p && (
                  <span
                    aria-hidden
                    className={`text-[10.4cqw] leading-none ${dragging ? 'z-20' : 'z-[1]'}`}
                    style={{
                      color: p.color === 'w' ? '#f8e8cb' : '#160a03',
                      textShadow: p.color === 'w' ? '0 1px 3px rgba(0,0,0,.85)' : '0 0 2px #d9a87c, 0 1px 1px rgba(0,0,0,.4)',
                      transform: dragging ? `translate(${drag!.dx}px, ${drag!.dy}px) scale(1.12)` : undefined,
                    }}
                  >
                    {GLYPH[p.type]}{'\uFE0E'}
                  </span>
                )}
                {isTarget && (
                  <span aria-hidden className={`absolute z-[2] rounded-full ${p ? 'inset-[6%] border-[5px] border-[#f2c879]/80' : 'h-[28%] w-[28%] bg-[#f2c879]/75'}`} />
                )}
              </button>
            );
          }),
        )}
        {arrows.length > 0 && (
          <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 z-30 h-full w-full" aria-hidden>
            {arrows.map(({ move, tone }) => {
              const [x1, y1] = center(move.slice(0, 2));
              const [x2, y2] = center(move.slice(2, 4));
              const len = Math.hypot(x2 - x1, y2 - y1);
              const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
              return (
                <path
                  key={move + tone}
                  transform={`translate(${x1} ${y1}) rotate(${deg})`}
                  d={`M0.25 -0.08H${len - 0.45}V-0.24L${len - 0.05} 0L${len - 0.45} 0.24V0.08H0.25Z`}
                  fill={tone === 'good' ? '#7fd493' : '#e2725b'}
                  stroke="#141c14"
                  strokeWidth={0.03}
                  opacity={0.92}
                />
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
