import { Chess } from 'chess.js';
import { prettyDate } from '../tableTalk/game';
import type { Example } from './examples';
import type { Lesson } from './lessons';
import { PATTERNS, type Pattern } from './patterns';
import type { Puzzle } from './trainer';

/** A mating pattern: its lesson, and two boards. First the bare picture, then how you get there. */
type Mate = Lesson & {
  key: Pattern;
  /** Said after every puzzle of this pattern. */
  seen: string;
  /** [position before their move, their move, the answer, what to say after] */
  boards: [string, string, string, string][];
};

/** In the order they're taught: the ones that come up most, first. */
const LIST: Record<Pattern, Omit<Mate, 'key'>> = {
  support: {
    title: 'Queen with a helper',
    why: 'The most common mate there is. The queen lands right next to the king, and the king can\'t take her because something guards her.',
    how: 'Find a square touching their king that one of your pieces already guards. A pawn, knight, bishop, rook, or your own king can be the helper. Then find a way to get the queen there.',
    rule: 'Which square next to the king do I already guard?',
    seen: 'Queen with a helper: she lands next to the king, and a guard means he can\'t take her.',
    boards: [
      ['5rk1/5p1p/5PpQ/8/8/8/5PPP/6K1 b - - 0 30', 'Re8', 'Qg7#', 'The pawn on f6 guards g7. The queen just had to step in.'],
      ['5rk1/5ppp/5P2/8/8/8/3Q1PPP/6K1 b - - 0 29', 'g6', 'Qh6 Kh8 Qg7#', 'Same picture, one move earlier. A pawn on f6 means g7 is yours, so bring the queen near it.'],
    ],
  },
  backRank: {
    title: 'Back rank',
    why: 'A castled king behind three unmoved pawns has nowhere to run. One rook on the back row ends it.',
    how: 'Look at their king: can it step forward? If its own pawns block it, count who guards the back row. If you have more pieces aimed there than they have guards, trade until the last one is mate.',
    rule: 'Can their king step off the back row?',
    seen: 'Back rank: the king is stuck behind its own pieces, so a check along the back row is mate.',
    boards: [
      ['1r4k1/5ppp/8/8/8/8/1P3PPP/3R2K1 b - - 0 28', 'Rxb2', 'Rd8#', 'The rook left to grab a pawn, and nobody was home.'],
      ['r5k1/pq3ppp/8/8/8/8/1P1Q1PPP/3R2K1 b - - 0 26', 'Qxb2', 'Qd8+ Rxd8 Rxd8#', 'One guard against two attackers. Give up the queen, and the second one mates.'],
    ],
  },
  ladder: {
    title: 'The ladder',
    why: 'Two rooks, or a queen and a rook, can walk any king to the edge without help.',
    how: 'One piece holds a row so the king can\'t cross it. The other checks on the next row. Then they swap jobs, one row at a time, until the king runs out of board.',
    rule: 'One holds the row. The other checks.',
    seen: 'The ladder: one piece holds the row next to the king, and the other gives check on the edge.',
    boards: [
      ['5k2/R7/1R6/8/8/8/8/6K1 b - - 0 50', 'Kg8', 'Rb8#', 'The a7 rook holds the whole seventh row, so the check on the eighth is mate.'],
      ['8/7k/R7/1R6/8/8/8/6K1 b - - 0 48', 'Kg7', 'Rb7+ Kf8 Ra8#', 'Leave the rook that holds the row alone and climb with the other one. Then swap.'],
    ],
  },
  smothered: {
    title: 'Smothered mate',
    why: 'A knight jumps over everything, so a king boxed in by its own pieces has no answer to a knight check.',
    how: 'Look for a king in the corner with its own pieces around it and your knight close by. The usual trick is a queen sacrifice that makes a rook fill the last empty square.',
    rule: 'Is the king boxed in? Where would a knight check?',
    seen: 'Smothered mate: the king\'s own pieces fill every square, and only a knight can reach it.',
    boards: [
      ['r6k/6pp/8/6N1/8/8/6PP/6K1 b - - 0 24', 'Rg8', 'Nf7#', 'The rook filled the king\'s last square. Nothing can block a knight.'],
      ['r4rk1/6pp/7N/8/2Q5/8/6PP/6K1 b - - 0 22', 'Kh8', 'Qg8+ Rxg8 Nf7#', 'The knight guards the queen, so the rook has to take. That fills the last square.'],
    ],
  },
  opera: {
    title: 'Opera mate',
    why: 'This one punishes a king still in the middle. It\'s named after a game Paul Morphy won at the Paris opera.',
    how: 'A bishop guards a square on the back row next to the king, and a rook lands on it. Look for an open file in front of an uncastled king and a bishop already pointing at the end of it.',
    rule: 'King in the middle? Rook to the square my bishop guards.',
    seen: 'Opera mate: the rook lands next to the king on the back row, and the bishop guards it.',
    boards: [
      ['1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 0 16', 'Nxb8', 'Rd8#', 'The bishop on g5 guards d8, and their own bishop blocks the way out.'],
      ['4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15', 'Nxd7', 'Qb8+ Nxb8 Rd8#', 'The real finish of Morphy\'s game. The knight was the only thing blocking the d-file, so he made it move.'],
    ],
  },
  pillsbury: {
    title: 'Rook and bishop, open g-file',
    why: 'When the pawn in front of a castled king is gone, a rook and a bishop cover everything between them.',
    how: 'The bishop takes the corner and the square in front of the king. The rook, or a queen standing in for it, takes the open file. Either one can give the last check.',
    rule: 'Is the g-file open? Rook on the file, bishop on the diagonal.',
    seen: 'Rook and bishop: the rook or queen owns the open file, and the bishop covers the corner.',
    boards: [
      ['5rk1/1r3p1p/5B2/8/8/3R4/1P3PPP/6K1 b - - 0 25', 'Rxb2', 'Rg3#', 'The bishop on f6 already covered g7 and h8. The rook only needed the file.'],
      ['r4rk1/1p2Bp1p/8/q7/8/3R4/P4PPP/6K1 b - - 0 23', 'Qxa2', 'Rg3+ Kh8 Bf6#', 'The same two pieces the other way around. The rook takes g8 away and the bishop mates.'],
    ],
  },
  anastasia: {
    title: "Anastasia's mate",
    why: 'A knight and a rook trap the king against the side of the board. It hides well because the knight looks too far away to matter.',
    how: 'A knight on e7 covers g8 and g6. Their own g7 pawn blocks the rest. If you can drag the king to the h-file, a rook check there is mate, even if it costs a queen.',
    rule: 'Knight on e7? Get a rook to the h-file.',
    seen: "Anastasia's mate: the knight covers the squares beside the king, and a rook checks down the edge.",
    boards: [
      ['5r1k/1b2NppQ/8/8/8/3R4/6PP/6K1 b - - 0 21', 'Kxh7', 'Rh3#', 'The knight covers g8 and g6, and the king\'s own pawn blocks g7.'],
      ['5rk1/1b2Nppp/8/7Q/8/3R4/6PP/6K1 b - - 0 20', 'Kh8', 'Qxh7+ Kxh7 Rh3#', 'The queen drags the king onto the open file, and the rook does the rest.'],
    ],
  },
  arabian: {
    title: 'Arabian mate',
    why: 'A rook and a knight can mate a king in the corner with nothing else around.',
    how: 'The knight on f6 does two jobs: it covers g8 and guards the rook on h7. Look for it whenever you have a rook on the seventh row and a knight that can reach f6.',
    rule: 'Rook on the seventh, knight to f6.',
    seen: 'Arabian mate: the rook lands next to a cornered king, and one knight guards it and covers the way out.',
    boards: [
      ['6k1/R7/5N2/8/8/8/6PP/6K1 b - - 0 40', 'Kh8', 'Rh7#', 'The knight guards the rook and covers g8 at the same time.'],
      ['6k1/R7/3b4/3N4/8/8/6PP/6K1 b - - 0 38', 'Bf8', 'Nf6+ Kh8 Rh7#', 'The knight check pushes the king into the corner, right where you want it.'],
    ],
  },
  boden: {
    title: 'Two bishops',
    why: "Two bishops on crossing diagonals can mate a king that castled queenside. It's also called Boden's mate.",
    how: 'One bishop already covers the squares beside the king. The other needs an open diagonal at it. If a pawn is in the way, look for a sacrifice that makes it move.',
    rule: 'Two bishops aimed at the king? What opens the second diagonal?',
    seen: 'Two bishops: one checks, and the other covers the squares beside the king.',
    boards: [
      ['2kr4/1p1n1ppp/2Q5/8/5B2/8/4BPPP/6K1 b - - 0 18', 'bxc6', 'Ba6#', 'The f4 bishop covers b8 and c7. The other one gives the check.'],
      ['r3k2r/pp1n1ppp/2p5/8/5B2/5Q2/4BPPP/6K1 b kq - 0 16', 'O-O-O', 'Qxc6+ bxc6 Ba6#', 'The queen takes on c6 only to make the b-pawn move. That opens a6.'],
    ],
  },
  dovetail: {
    title: 'Dovetail mate',
    why: 'A queen touching the king at a corner covers almost every square. Two of his own pieces block the rest.',
    how: 'When the king comes out, look at the two squares behind him. If his own pieces are on both, a guarded queen on the opposite corner is mate.',
    rule: 'Are the two squares behind the king blocked?',
    seen: 'Dovetail mate: the queen touches a corner of the king, and his own pieces block the two squares she misses.',
    boards: [
      ['8/3Q2pk/7p/8/4P3/8/5PPP/6K1 b - - 0 35', 'Kg6', 'Qf5#', 'The e4 pawn guards the queen. The king\'s own pawns on g7 and h6 block the only squares she misses.'],
      ['5Q1r/4nBpk/7p/8/4P3/8/5PPP/6K1 b - - 0 33', 'Ng8', 'Bg6+ Kxg6 Qf5#', 'The bishop pulls the king forward, and his own pawns shut the door behind him.'],
    ],
  },
};

export const MATES: Mate[] = PATTERNS.map((key) => ({ key, ...LIST[key] }));

export const MIX: Lesson = {
  key: 'mix',
  title: 'Mixed mates',
  why: "In a real game nobody tells you which pattern is there. These come from the patterns you've practiced, in no order.",
  how: "Start with the king. Which squares can he reach, and which are blocked by his own pieces? Then find the check that covers what's left.",
  rule: 'Where can the king go? What check takes that away?',
};

/** Two new patterns, then a mix. Once every pattern is done, it goes around again. */
const COURSE: Lesson[] = MATES.flatMap((m, i) => (i % 2 ? [m, MIX] : [m]));
export const nextMate = (done: number) => COURSE[done % COURSE.length];

export function mateExamples(key: Pattern): Example[] {
  return LIST[key].boards.map(([before, reply, answer, after], i) => {
    const c = new Chess(before);
    const m = c.move(reply);
    const n = (answer.split(' ').length + 1) / 2;
    return {
      id: `x:${key}${i}`, fen: c.fen(), prev: { fen: before, move: m.from + m.to, san: m.san },
      line: answer.split(' '), also: [], played: '', seat: 'w' as const, tags: [], after,
      ask: n === 1
        ? { head: 'Mate in one', body: `They just played ${m.san}. Finish it.` }
        : { head: `Now set it up: mate in ${n}`, body: `They just played ${m.san}. How do you reach the same picture?` },
    };
  });
}

/** What to say once a mate is on the board. In a mix, this is where the pattern gets its name. */
export function afterMate(p: Puzzle): string {
  const seen = LIST[p.pattern as Pattern].seen;
  if (!p.mine) return seen;
  const { date, playedSan } = p.mine;
  return `${seen} From your game on ${prettyDate(date)}, ${date.slice(0, 4)}. You played ${playedSan} and missed it.`;
}
