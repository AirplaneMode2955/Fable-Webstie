import { track } from './track';

/** Finishes and shares for the games that are pages on this site. Same event names as public/arcade/shell.js. */
export function arcadeTrack(what: 'finish' | 'share', game: string, more: Record<string, string | number> = {}) {
  track(`arcade_${what}`, { game, ...more });
}
