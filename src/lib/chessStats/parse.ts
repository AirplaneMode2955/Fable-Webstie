/**
 * Turns raw Chess.com public-API game objects into the slim records the
 * dashboard works from. Pure functions only: no fetch, no DOM.
 */

export const CHESS_USERNAME = 'EldrickLover';

export type TimeClass = 'rapid' | 'blitz' | 'bullet' | 'daily';
export type Outcome = 'win' | 'draw' | 'loss';
export type Color = 'white' | 'black';

/** One game, from my side of the board. */
export type Game = {
  url: string;
  /** Unix seconds. */
  end: number;
  tc: TimeClass;
  rated: boolean;
  color: Color;
  result: Outcome;
  /** How it ended, as a Chess.com result code (checkmated, resigned, timeout…). */
  how: string;
  myRating: number;
  oppRating: number;
  opp: string;
  /** Full opening name, e.g. "Sicilian Defense Alapin Variation". Empty when unknown. */
  opening: string;
  /** Opening family, e.g. "Sicilian Defense". */
  family: string;
  /** Full moves played. 0 when the PGN is missing. */
  moves: number;
  /** My CAPS accuracy, when Chess.com ran a review. */
  accuracy?: number;
};

type RawSide = { username?: string; rating?: number; result?: string };
export type RawGame = {
  url?: string;
  end_time?: number;
  time_class?: string;
  rated?: boolean;
  rules?: string;
  eco?: string;
  pgn?: string;
  white?: RawSide;
  black?: RawSide;
  accuracies?: { white?: number; black?: number };
};

const DRAW_CODES = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
]);

const TIME_CLASSES: TimeClass[] = ['rapid', 'blitz', 'bullet', 'daily'];

export function outcomeOf(code: string): Outcome {
  if (code === 'win') return 'win';
  if (DRAW_CODES.has(code)) return 'draw';
  return 'loss';
}

const HOW_LABELS: Record<string, string> = {
  checkmated: 'Checkmate',
  resigned: 'Resignation',
  timeout: 'Time',
  abandoned: 'Abandoned',
  agreed: 'Agreement',
  repetition: 'Repetition',
  stalemate: 'Stalemate',
  insufficient: 'Insufficient material',
  '50move': '50-move rule',
  timevsinsufficient: 'Time vs. insufficient',
};

export function howLabel(code: string): string {
  return HOW_LABELS[code] ?? code.charAt(0).toUpperCase() + code.slice(1);
}

const APOSTROPHES: Record<string, string> = {
  Queens: "Queen's",
  Kings: "King's",
  Bishops: "Bishop's",
  Alekhines: "Alekhine's",
  Petrovs: "Petrov's",
  Owens: "Owen's",
  Birds: "Bird's",
  Philidors: "Philidor's",
};

/**
 * "https://www.chess.com/openings/Sicilian-Defense-Alapin-Variation-2...d5"
 * → "Sicilian Defense Alapin Variation". Move suffixes are dropped.
 */
export function openingName(ecoUrl: string | undefined): string {
  if (!ecoUrl) return '';
  const slug = ecoUrl.split('/openings/')[1];
  if (!slug) return '';
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    /* keep the raw slug */
  }
  const words: string[] = [];
  for (const part of decoded.split('-')) {
    // The first token with a digit starts the move list ("3.Bc4", "2...d5").
    if (/\d/.test(part)) break;
    if (!part) continue;
    words.push(APOSTROPHES[part] ?? part);
  }
  return words.join(' ');
}

const FAMILY_ENDS = ['Opening', 'Defense', 'Game', 'Gambit', 'Attack', 'System', 'Countergambit'];

/** "Ruy Lopez Opening Morphy Defense" → "Ruy Lopez Opening". */
export function openingFamily(name: string): string {
  if (!name) return 'Unknown';
  const words = name.split(' ');
  const cut = words.findIndex((w) => FAMILY_ENDS.includes(w));
  if (cut >= 0) return words.slice(0, cut + 1).join(' ');
  return words.slice(0, 3).join(' ');
}

/** Full moves in a PGN: the last "N." move number in the movetext. */
export function moveCount(pgn: string | undefined): number {
  if (!pgn) return 0;
  // Drop header tag lines and {comments}: Chess.com puts a [%clk …] inside every move's comment.
  const body = pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ');
  let max = 0;
  for (const m of body.matchAll(/(?:^|\s)(\d+)\.(?!\d)/g)) {
    const n = Number(m[1]);
    if (n > max) max = n;
  }
  return max;
}

/**
 * Slim one raw game. Returns null for variants (Chess960, etc.), games the
 * user did not play in, and anything missing the fields the dashboard needs.
 */
export function slimGame(raw: RawGame, username = CHESS_USERNAME): Game | null {
  if (raw.rules && raw.rules !== 'chess') return null;
  const tc = raw.time_class as TimeClass;
  if (!TIME_CLASSES.includes(tc)) return null;
  if (!raw.white || !raw.black || !raw.end_time || !raw.url) return null;

  const me = username.toLowerCase();
  let color: Color;
  if (raw.white.username?.toLowerCase() === me) color = 'white';
  else if (raw.black.username?.toLowerCase() === me) color = 'black';
  else return null;

  const mine = raw[color]!;
  const theirs = raw[color === 'white' ? 'black' : 'white']!;
  const myCode = mine.result ?? '';
  const result = outcomeOf(myCode);
  const how = result === 'win' ? theirs.result ?? 'win' : myCode;
  const opening = openingName(raw.eco);

  const game: Game = {
    url: raw.url,
    end: raw.end_time,
    tc,
    rated: raw.rated !== false,
    color,
    result,
    how,
    myRating: mine.rating ?? 0,
    oppRating: theirs.rating ?? 0,
    opp: theirs.username ?? 'unknown',
    opening,
    family: openingFamily(opening),
    moves: moveCount(raw.pgn),
  };
  const acc = raw.accuracies?.[color];
  if (typeof acc === 'number') game.accuracy = acc;
  return game;
}

export function slimGames(raws: RawGame[], username = CHESS_USERNAME): Game[] {
  const out: Game[] = [];
  for (const r of raws) {
    const g = slimGame(r, username);
    if (g) out.push(g);
  }
  return out.sort((a, b) => a.end - b.end);
}
