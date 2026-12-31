import { Chess } from 'chess.js';
import { mateExamples } from './mates';
import { PATTERNS, type Pattern } from './patterns';
import { fromMine, replyTo, type Mine, type Puzzle, type Theme } from './trainer';

export type Example = Puzzle & { ask?: { head: string; body: string }; after?: string };

/** One of my games for each lesson: first punish my move, then find the better one. */
const GAMES: Partial<Record<Theme, string>> = {
  reply: '180015445192-16', // 9. Qa4 left the knight on e5 hanging
  trade: '190580932732-62', // 32. Rxb2 walked into Qc1+
  forcing: '190592409336-44', // 23. Rxe8+ with Bh6 mate on the board
  ahead: '191321877824-73', // 37... Qf5+ gave the queen away instead of Qh1 mate
  pawn: '184278720712-35', // 18... e5 let the f-pawn take with an attack
};

function opening(line: string, answer: string, seat: 'w' | 'b', ask: Example['ask'], after: string): Example {
  const c = new Chess();
  const moves = line.split(' ');
  moves.slice(0, -1).forEach((m) => c.move(m));
  const before = c.fen();
  const m = c.move(moves[moves.length - 1]);
  return {
    id: `x:${answer}`, fen: c.fen(), prev: { fen: before, move: m.from + m.to, san: m.san },
    line: [answer], also: [], played: '', seat, tags: [], ask, after,
  };
}

const ENGLUND = 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2';

export function examples(key: Theme, mine: Mine[]): Example[] {
  if (key === 'mix') return [];
  if (PATTERNS.includes(key as Pattern)) return mateExamples(key as Pattern);
  if (key === 'opening') {
    return [
      opening(`${ENGLUND} Bc3`, 'Bb4', 'w',
        { head: 'White blocked with the bishop', body: '6. Bc3 looks natural. Be Black. How does it lose?' },
        "The bishop is pinned to White's king, and it was all that shielded the rook. White is losing already."),
      opening(ENGLUND, 'Nc3', 'w',
        { head: 'Now do it right', body: 'The queen took on b2 and is eyeing your rook. Find the block.' },
        'Now your own queen guards the rook, and Rb1 is coming to chase theirs. White is clearly better.'),
    ];
  }
  const m = mine.find((x) => x.id === GAMES[key])!;
  return [replyTo(m), { ...fromMine(m), ask: { head: 'Same position. Your turn', body: `You played ${m.playedSan}. Find something better.` } }];
}
