import { sendGAEvent } from '@next/third-parties/google';

/** Finishes and shares for the games that are pages on this site. Same event names as public/arcade/shell.js. */
export function arcadeTrack(what: 'finish' | 'share', game: string, more: Record<string, string | number> = {}) {
  if (!/(^|\.)jettiverson\.com$/.test(window.location.hostname)) return;
  sendGAEvent('event', `arcade_${what}`, { game, ...more });
}
