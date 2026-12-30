import { describe, expect, it } from 'vitest';
import { playerName, topScores, winIn, type Score } from './chessWin';

const scholars = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];
const fools = ['f3', 'e5', 'g4', 'Qh4#'];

describe('winIn', () => {
  it('counts a real checkmate by the side the visitor played', () => {
    expect(winIn(scholars, 'White')).toBe(4);
    expect(winIn(fools, 'Black')).toBe(2);
  });
  it('turns down losses, unfinished games, illegal moves and junk', () => {
    expect(winIn(scholars, 'Black')).toBeNull();
    expect(winIn(scholars.slice(0, 6), 'White')).toBeNull();
    expect(winIn(['e4', 'e5', 'Ke4', 'Qh4#'], 'Black')).toBeNull();
    expect(winIn(undefined, 'White')).toBeNull();
    expect(winIn([1, 2, 3, 4], 'White')).toBeNull();
  });
});

describe('board', () => {
  it('cleans names and turns down rude ones', () => {
    expect(playerName('  Izzy   I. ')).toBe('Izzy I.');
    expect(playerName('sh1t head')).toBeNull();
    expect(playerName(' \n ')).toBeNull();
    expect(playerName('x'.repeat(40))).toHaveLength(24);
  });
  it('keeps one line per name and five in all', () => {
    const row = (name: string, moves: number): Score => ({ name, moves, difficulty: 'Jett', color: 'White', playedAt: '' });
    const out = topScores([row('A', 10), row('a', 12), row('B', 13), row('fuck', 14), row('C', 15), row('D', 16), row('E', 17), row('F', 18)]);
    expect(out.map((r) => r.name)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });
});
