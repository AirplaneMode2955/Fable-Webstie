import css from './blunder.module.css';

/* The same glyphs as the other chess games. The pawn is drawn because iOS turns its glyph into a blob. */
const GLYPH: Record<string, string> = { n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

export default function Piece({ color, type }: { color: 'w' | 'b'; type: string }) {
  return (
    <span aria-hidden className={`${css.piece} ${color === 'w' ? css.white : css.black}`}>
      {GLYPH[type] ?? (
        <svg viewBox="0 0 100 100" fill="currentColor">
          <circle cx="50" cy="30" r="15" />
          <path d="M50,45 C39,45 33,57 31,67 C29,75 25,79 23,83 L77,83 C75,79 71,75 69,67 C67,57 61,45 50,45 Z" />
          <rect x="17" y="83" width="66" height="11" rx="5.5" />
        </svg>
      )}
    </span>
  );
}
