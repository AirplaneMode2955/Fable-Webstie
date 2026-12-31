/**
 * Name the mating pattern on the board. Used by scripts/trainer/mates.mjs to sort puzzles, and by the
 * tests to check them. Only imports chess.js, so plain Node can load it.
 */
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export const PATTERNS = ['support', 'backRank', 'ladder', 'smothered', 'opera', 'pillsbury', 'anastasia', 'arabian', 'boden', 'dovetail'] as const;
export type Pattern = (typeof PATTERNS)[number];

const at = (f: number, r: number) => (f < 0 || f > 7 || r < 0 || r > 7 ? null : (('abcdefgh'[f] + (r + 1)) as Square));
const xy = (sq: string): [number, number] => [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];

/** The pattern of a finished checkmate, or null when it isn't one of ours. */
export function patternOf(fen: string): Pattern | null {
  const c = new Chess(fen);
  if (!c.isCheckmate()) return null;
  const them = c.turn();
  const us: Color = them === 'w' ? 'b' : 'w';
  const king = c.findPiece({ type: 'k', color: them })[0];
  const checks = c.attackers(king, us);
  if (checks.length !== 1) return null;
  const by = checks[0];
  const type = c.get(by)!.type;
  const [kf, kr] = xy(king);
  const [bf, br] = xy(by);
  const df = bf - kf, dr = br - kr;
  const next = Math.max(Math.abs(df), Math.abs(dr)) === 1;
  const straight = df === 0 || dr === 0;

  const around = [-1, 0, 1].flatMap((f) => [-1, 0, 1].map((r) => at(kf + f, kr + r))).filter((s): s is Square => !!s && s !== king);
  const own = (s: Square | null) => !!s && c.get(s)?.color === them;
  const guards = (s: Square, t: PieceSymbol) => c.attackers(s, us).some((g) => g !== by && c.get(g)!.type === t);
  /** A knight that far from the king, in files and ranks. */
  const knight = (s: Square, ok: (f: number, r: number) => boolean) =>
    c.attackers(s, us).some((g) => c.get(g)!.type === 'n' && ok(Math.abs(xy(g)[0] - kf), Math.abs(xy(g)[1] - kr)));
  /** Squares the king could step to if nothing guarded them. */
  const open = around.filter((s) => !own(s) && s !== by);
  const heavy = type === 'r' || type === 'q';
  const home = them === 'w' ? 0 : 7;
  const corner = (kf === 0 || kf === 7) && (kr === 0 || kr === 7);

  if (type === 'n') return around.every(own) ? 'smothered' : null;

  if (type === 'b') {
    if (corner && next === false && open.length && open.every((s) => guards(s, 'r') || guards(s, 'q')) && open.some((s) => xy(s)[0] !== kf)) return 'pillsbury';
    return !next && open.some((s) => guards(s, 'b')) && open.every((s) => guards(s, 'b') || c.attackers(s, us).includes(by)) ? 'boden' : null;
  }
  if (!heavy) return null;

  if (type === 'q' && next && !straight) {
    // The two squares behind the king, seen from the queen, are filled by its own pieces.
    if (own(at(kf - df, kr)) && own(at(kf, kr - dr)) && !own(at(kf - df, kr - dr))) return 'dovetail';
  }
  if (type === 'r' && next && corner && knight(by, (f, r) => f === 2 && r === 2)) return 'arabian';
  // Only for a king still in the middle, which is what the lesson is about.
  if (type === 'r' && next && dr === 0 && kr === home && kf >= 2 && kf <= 5 && guards(by, 'b')) return 'opera';
  // Down the open file at a castled king, with a bishop on the squares beside it.
  if (type === 'r' && df === 0 && kr === home && (kf === 1 || kf === 6) && open.some((s) => guards(s, 'b')) && open.every((s) => guards(s, 'b') || c.attackers(s, us).includes(by))) return 'pillsbury';
  if (type === 'q' && next) return 'support';
  if (!straight) return null;

  // From here on the check comes down a rank or file along the edge of the board.
  const edgeFile = df === 0 && (kf === 0 || kf === 7);
  const edgeRank = dr === 0 && (kr === 0 || kr === 7);
  if (!edgeFile && !edgeRank) return null;
  const inner = [-1, 0, 1]
    .map((i) => (edgeFile ? at(kf ? kf - 1 : 1, kr + i) : at(kf + i, kr ? kr - 1 : 1)))
    .filter((s): s is Square => !!s);
  const free = inner.filter((s) => !own(s));
  if (edgeFile && inner.some(own) && free.length >= 1 && free.every((s) => knight(s, (f) => f === 3))) return 'anastasia';
  if (dr === 0 && kr === home && !free.length) return 'backRank';
  const line = (s: string) => (edgeFile ? s[0] : s[1]);
  const wall = free.length >= 2 && free.every((s) => c.attackers(s, us).some((g) => g !== by && 'rq'.includes(c.get(g)!.type) && line(g) === line(s)));
  if (wall) return 'ladder';
  if (dr === 0 && kr === home && free.length === 1 && inner.length === 3) return 'backRank';
  return null;
}
