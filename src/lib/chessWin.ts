/**
 * What the Play Me in Chess board will accept. The browser sends the moves of the
 * game; the server plays them again, so a made-up move count gets nowhere.
 */
import { Chess } from 'chess.js';
import { isRude } from './golfRecords';

export const DIFFICULTIES = ['Casual Jett', 'Jett', 'Jett on a good day'];
export const BOARD_SIZE = 5;

export type Score = { name: string; moves: number; difficulty: string; color: string; playedAt: string };

/** How many moves the visitor took to checkmate the bot, or null if this game is not that. */
export function winIn(game: unknown, color: string): number | null {
  if (!Array.isArray(game) || game.length < 4 || game.length > 1000) return null;
  const c = new Chess();
  for (const san of game) {
    if (typeof san !== 'string' || san.length > 10) return null;
    try {
      c.move(san);
    } catch {
      return null;
    }
  }
  if (!c.isCheckmate()) return null;
  const winner = c.turn() === 'w' ? 'Black' : 'White';
  return winner === color ? Math.ceil(game.length / 2) : null;
}

/** Up to 24 characters, or null if it is empty or not fit for the board. */
export function playerName(v: unknown): string | null {
  const n = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/ +/g, ' ').trim().slice(0, 24).trim() : '';
  return !n || isRude(n) ? null : n;
}

/** Best game per name, fewest moves first. Rows arrive in that order. */
export function topScores(rows: Score[]): Score[] {
  const seen = new Set<string>();
  return rows
    .filter((r) => playerName(r.name) && !seen.has(r.name.toLowerCase()) && seen.add(r.name.toLowerCase()))
    .slice(0, BOARD_SIZE);
}
