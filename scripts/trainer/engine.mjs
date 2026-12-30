/* The Stockfish helpers live with Blunder of the Day; its node_modules holds the engine and chess.js. */
import { createRequire } from 'node:module';

export { pool, solve, winPct } from '../blunders/engine.mjs';
export const { Chess } = createRequire(new URL('../blunders/engine.mjs', import.meta.url))('chess.js');
