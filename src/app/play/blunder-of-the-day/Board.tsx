'use client';

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Chess, type Square } from 'chess.js';
import { legalTargets, movePieces, pathOf, sideToMove } from '@/lib/blunder/game';
import css from './blunder.module.css';
import Piece from './Piece';

const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Arrow = { move: string; tone: 'good' | 'bad' };
export type Flash = { from: string; to: string; tone: keyof typeof BADGE };
/** The mark on the square a judged move landed on. */
const BADGE = {
  good: { mark: '✓', color: 'var(--good)' },
  bad: { mark: '✕', color: 'var(--bad)' },
  brilliant: { mark: '!!', color: 'var(--brilliant)' },
};

type Props = {
  fen: string;
  flipped: boolean;
  disabled: boolean;
  /** Square to ring as the hint. */
  hint?: string;
  flash?: Flash;
  arrows?: Arrow[];
  /** The last move, tinted. */
  last?: [string, string];
  onMove: (from: string, to: string) => void;
};

/**
 * Click-click, drag, or arrow keys + Enter. Give it a new `fen` and the pieces glide there by
 * themselves; knights turn a corner on the way. Dragging moves the element directly, with no
 * React render per pointer event, so it stays smooth on phones.
 */
export default function Board({ fen, flipped, disabled, hint, flash, arrows = [], last, onMove }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState(flipped ? 'e7' : 'e2');
  const [shown, setShown] = useState(() => ({ fen, n: 0, pieces: movePieces([], fen, 0) }));
  // Work out where each piece went as soon as a new position arrives, before anything paints.
  if (shown.fen !== fen) setShown({ fen, n: shown.n + 1, pieces: movePieces(shown.pieces, fen, shown.n + 1) });
  const { pieces } = shown;

  const els = useRef(new Map<string, HTMLDivElement>());
  const was = useRef(new Map<string, string>());
  const drag = useRef<{ from: string; id: string; x: number; y: number; dx: number; dy: number; moved: boolean; wasSel: boolean } | null>(null);
  /** The piece just let go of, and how far from its square, so it settles from there. */
  const dropped = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = sideToMove(fen);
  const active = disabled ? null : sel;
  const targets = useMemo(() => (active ? legalTargets(fen, active) : []), [fen, active]);
  const inCheck = chess.isCheck() ? chess.findPiece({ type: 'k', color: turn })[0] : undefined;

  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? '12345678' : '87654321';
  const col = (sq: string) => files.indexOf(sq[0]);
  const row = (sq: string) => ranks.indexOf(sq[1]);
  const mine = (sq: string) => chess.get(sq as Square)?.color === turn;

  /** Run a piece through some offsets (in pixels) from where it now belongs, ending at home. */
  function glide(id: string, offsets: [number, number][], ms: number) {
    const el = els.current.get(id);
    if (!el) return;
    el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel());
    el.style.transform = '';
    el.style.zIndex = '';
    if (calm()) return;
    const corner = offsets.length > 1;
    el.style.zIndex = '5';
    const anim = el.animate(
      [...offsets, [0, 0]].map(([x, y], i) => ({
        transform: `translate(${x}px, ${y}px)`,
        // Two squares, then one: the corner comes two thirds of the way through.
        offset: corner ? [0, 0.62, 1][i] : i,
        easing: corner ? ['cubic-bezier(.4,0,.6,.9)', 'cubic-bezier(.2,.6,.3,1)', 'linear'][i] : 'cubic-bezier(.25,.75,.25,1)',
      })),
      { duration: ms, id: 'glide' },
    );
    anim.onfinish = () => { el.style.zIndex = ''; };
  }

  useLayoutEffect(() => {
    const size = (wrap.current?.clientWidth ?? 0) / 8;
    const drop = dropped.current;
    dropped.current = null;
    const next = new Map<string, string>();
    for (const p of pieces) {
      if (p.gone) continue;
      const from = was.current.get(p.id);
      next.set(p.id, p.sq);
      if (!from || from === p.sq) continue;
      const off = (sq: string): [number, number] => [(col(sq) - col(p.sq)) * size, (row(sq) - row(p.sq)) * size];
      if (drop?.id === p.id) {
        const [x, y] = off(from);
        glide(p.id, [[x + drop.dx, y + drop.dy]], 110);
      } else {
        const path = pathOf(from, p.sq).slice(0, -1).map(off);
        glide(p.id, path, path.length > 1 ? 380 : 260);
      }
    }
    was.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pieces]);

  function pick(sq: string) {
    if (disabled) return;
    if (active && targets.includes(sq)) {
      setSel(null);
      onMove(active, sq);
    } else setSel(mine(sq) && sq !== active ? sq : null);
  }

  function squareAt(x: number, y: number): string | null {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return null;
    const c = Math.floor(((x - r.left) / r.width) * 8);
    const w = Math.floor(((y - r.top) / r.height) * 8);
    return c < 0 || c > 7 || w < 0 || w > 7 ? null : files[c] + ranks[w];
  }

  function onDown(e: PointerEvent) {
    if (disabled || e.button !== 0 || drag.current) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    setFocus(sq);
    const piece = pieces.find((p) => p.sq === sq && !p.gone);
    if (!piece || !mine(sq)) return pick(sq);
    wrap.current?.setPointerCapture(e.pointerId);
    drag.current = { from: sq, id: piece.id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false, wasSel: active === sq };
    setSel(sq);
  }
  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    const el = d && els.current.get(d.id);
    if (!d || !el) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(d.dx, d.dy) < 6) return;
    d.moved = true;
    el.style.zIndex = '9';
    el.style.transform = `translate(${d.dx}px, ${d.dy}px) scale(1.12)`;
  }
  function onUp(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.moved) {
      if (d.wasSel) setSel(null);
      return;
    }
    const to = squareAt(e.clientX, e.clientY);
    if (!disabled && to && legalTargets(fen, d.from).includes(to)) {
      dropped.current = d;
      setSel(null);
      onMove(d.from, to);
    } else glide(d.id, [[d.dx, d.dy]], 200);
  }
  function onCancel() {
    const d = drag.current;
    drag.current = null;
    if (d) glide(d.id, [[d.dx, d.dy]], 200);
  }

  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) {
      e.preventDefault();
      const c = Math.min(7, Math.max(0, col(focus) + step[0]));
      const r = Math.min(7, Math.max(0, row(focus) + step[1]));
      const next = files[c] + ranks[r];
      setFocus(next);
      wrap.current?.querySelector<HTMLElement>(`[data-sq="${next}"]`)?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(focus);
    } else if (e.key === 'Escape') setSel(null);
  }

  return (
    <div className={css.frame}>
      <div
        ref={wrap}
        role="group"
        aria-label={`Chess board, ${turn === 'w' ? 'White' : 'Black'} to move`}
        className={css.board}
        style={{ touchAction: disabled ? undefined : 'none' }}
        onPointerDown={onDown}
        onPointerMove={onPointerMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onKeyDown={onKey}
      >
        {[...ranks].map((r, y) =>
          [...files].map((f, x) => {
            const sq = f + r;
            const p = chess.get(sq as Square);
            const isTarget = targets.includes(sq);
            const lit = flash && (flash.from === sq || flash.to === sq);
            const tint = [
              css.tint,
              lit ? { good: css.right, bad: css.wrong, brilliant: css.bright }[flash.tone] : last?.includes(sq) && css.last,
              hint === sq ? css.hint : active === sq && css.sel,
              inCheck === sq && css.check,
            ].filter(Boolean).join(' ');
            return (
              <button
                key={sq}
                type="button"
                data-sq={sq}
                tabIndex={focus === sq ? 0 : -1}
                aria-label={`${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAME[p.type]}` : ''}${isTarget ? ', legal move' : ''}${hint === sq ? ', hint' : ''}`}
                aria-pressed={active === sq}
                className={`${css.sq} ${(x + y) % 2 ? css.dark : css.light}`}
                style={{ cursor: disabled ? 'var(--cursor-ring)' : isTarget ? 'var(--cursor-ring-active)' : p?.color === turn ? 'grab' : 'var(--cursor-ring)' }}
              >
                <span aria-hidden className={tint} />
                {x === 0 && <span aria-hidden className={`${css.coord} ${css.rank}`}>{r}</span>}
                {y === 7 && <span aria-hidden className={`${css.coord} ${css.file}`}>{f}</span>}
                {isTarget && <span aria-hidden className={p ? css.ring : css.dot} />}
                {flash?.to === sq && (
                  <span aria-hidden className={css.badge} style={{ background: BADGE[flash.tone].color }}>
                    {BADGE[flash.tone].mark}
                  </span>
                )}
              </button>
            );
          }),
        )}
        {pieces.map((p) => (
          <div
            key={p.id}
            ref={(el) => {
              if (el) els.current.set(p.id, el);
              else els.current.delete(p.id);
            }}
            data-piece={p.gone ? undefined : p.sq}
            className={`${css.slot} ${p.gone ? css.gone : ''}`}
            style={{ left: `${col(p.sq) * 12.5}%`, top: `${row(p.sq) * 12.5}%` }}
          >
            <Piece color={p.color} type={p.type} />
          </div>
        ))}
        {arrows.length > 0 && <Arrows arrows={arrows} at={(sq) => [col(sq) + 0.5, row(sq) + 0.5]} />}
      </div>
    </div>
  );
}

/** Straight arrows, except knights, which get an L. */
function Arrows({ arrows, at }: { arrows: Arrow[]; at: (sq: string) => [number, number] }) {
  const paths: string[][] = [];
  for (const { move } of arrows) {
    const from = move.slice(0, 2);
    const to = move.slice(2, 4);
    const path = pathOf(from, to);
    // Two knight moves from one square can share their long side. Send the second the other way round.
    const clash = path.length === 3 && paths.some((o) => o[0] === from && o[1] === path[1]);
    paths.push(clash ? pathOf(from, to, true) : path);
  }
  return (
    <svg viewBox="0 0 8 8" className={css.arrows} aria-hidden>
      {arrows.map(({ move, tone }, i) => {
        const pts = paths[i].map(at);
        const n = pts.length;
        const [x2, y2] = pts[n - 1];
        const [px, py] = pts[n - 2];
        const len = Math.hypot(x2 - px, y2 - py);
        const [ux, uy] = [(x2 - px) / len, (y2 - py) / len];
        const toward = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
        const start = [0, 1].map((k) => pts[0][k] + ((pts[1][k] - pts[0][k]) / toward) * 0.28);
        const neck = [x2 - ux * 0.4, y2 - uy * 0.4];
        const line = [start, ...pts.slice(1, -1), neck].map((p) => p.join(' ')).join('L');
        const head = `M${x2 - ux * 0.06} ${y2 - uy * 0.06}L${neck[0] - uy * 0.23} ${neck[1] + ux * 0.23}L${neck[0] + uy * 0.23} ${neck[1] - ux * 0.23}Z`;
        const color = tone === 'good' ? '#4fb06a' : '#e2553b';
        return (
          <g key={move + tone} data-arrow={move} opacity={0.93} strokeLinejoin="round">
            <path d={`M${line}`} fill="none" stroke="#fff4de" strokeWidth={0.22} />
            <path d={head} fill="#fff4de" stroke="#fff4de" strokeWidth={0.08} />
            <path d={`M${line}`} fill="none" stroke={color} strokeWidth={0.15} />
            <path d={head} fill={color} />
          </g>
        );
      })}
    </svg>
  );
}
