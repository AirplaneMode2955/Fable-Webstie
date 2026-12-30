import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '../app/api/chess-leaderboard/route';

const game = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];
const row = (Name: string, Moves: number) => ({ fields: { Name, Moves, Difficulty: 'Jett', Color: 'White' } });
let rows: ReturnType<typeof row>[];
let saved: { Name: string; Moves: number }[];
let asked: string[];
let ip = 0;
const post = (body: object) =>
  POST(new NextRequest('http://x/api', { method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': `10.0.0.${++ip}` } }));

beforeEach(() => {
  rows = [];
  saved = [];
  asked = [];
  vi.stubEnv('AIRTABLE_API_KEY', 'test');
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    asked.push(String(url));
    if (init?.method === 'POST') saved.push(JSON.parse(String(init.body)).records[0].fields);
    return new Response(JSON.stringify({ records: rows }));
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('chess leaderboard', () => {
  it('counts the moves itself, whatever the browser claims', async () => {
    const r = await post({ name: 'Izzy', moves: 1, difficulty: 'Jett', color: 'White', game });
    expect((await r.json()).scores).toMatchObject([{ name: 'Izzy', moves: 4 }]);
    expect(saved).toMatchObject([{ Name: 'Izzy', Moves: 4 }]);
  });
  it('saves nothing for a claim with no game, a rude name or a made-up level', async () => {
    const ok = { name: 'A', difficulty: 'Jett', color: 'White', game };
    for (const bad of [{ ...ok, game: undefined, moves: 2 }, { ...ok, name: 'shit' }, { ...ok, difficulty: "x'" }]) expect((await post(bad)).status).toBe(400);
    expect(saved).toEqual([]);
  });
  it('does not write a game that misses the board', async () => {
    rows = ['A', 'B', 'C', 'D', 'E'].map((n) => row(n, 3));
    expect((await (await post({ name: 'Z', difficulty: 'Jett', color: 'White', game })).json()).ok).toBe(true);
    expect(saved).toEqual([]);
  });
  it('reads one level at a time', async () => {
    await GET(new NextRequest('http://x/api?difficulty=Casual%20Jett'));
    expect(new URL(asked[0]).searchParams.get('filterByFormula')).toBe("{Difficulty}='Casual Jett'");
  });
});
