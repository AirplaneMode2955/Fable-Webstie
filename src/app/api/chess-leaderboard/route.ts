import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '../../../lib/chat';
import { DIFFICULTIES, playerName, topScores, winIn, type Score } from '../../../lib/chessWin';

export const dynamic = 'force-dynamic';

const AIRTABLE_API_URL = 'https://api.airtable.com/v0/app3bMurOKZmdWma0/tblaixwlPauqAEpq2';

// A real win takes minutes, so five saves in ten minutes is plenty.
const allow = createRateLimiter(5, 10 * 60 * 1000);

function airtableHeaders() {
  const token = process.env.AIRTABLE_API_KEY;
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : null;
}

/** The board for one difficulty, fewest moves first. */
async function board(headers: Record<string, string>, difficulty: string): Promise<Score[]> {
  const q = new URLSearchParams({
    maxRecords: '50',
    // `difficulty` is always one of DIFFICULTIES, never raw input
    filterByFormula: `{Difficulty}='${difficulty}'`,
    'sort[0][field]': 'Moves',
    'sort[0][direction]': 'asc',
  });
  const res = await fetch(`${AIRTABLE_API_URL}?${q}`, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error(`Airtable ${res.status} ${await res.text().catch(() => '')}`);
  const data = await res.json();
  return topScores(
    (data.records ?? []).map((r: { fields: Record<string, unknown> }) => ({
      name: String(r.fields.Name ?? ''),
      moves: Number(r.fields.Moves ?? 0),
      difficulty: String(r.fields.Difficulty ?? ''),
      color: String(r.fields.Color ?? ''),
      playedAt: String(r.fields.PlayedAt ?? ''),
    })),
  );
}

export async function GET(request: NextRequest) {
  const headers = airtableHeaders();
  if (!headers) return NextResponse.json({ scores: [], error: 'leaderboard not configured' });
  const asked = request.nextUrl.searchParams.get('difficulty') ?? 'Jett';
  if (!DIFFICULTIES.includes(asked)) return NextResponse.json({ scores: [], error: 'invalid difficulty' }, { status: 400 });
  try {
    return NextResponse.json({ scores: await board(headers, asked) });
  } catch (e) {
    console.error('chess-leaderboard GET', e);
    return NextResponse.json({ scores: [], error: 'leaderboard unavailable' });
  }
}

export async function POST(request: NextRequest) {
  const headers = airtableHeaders();
  if (!headers) return NextResponse.json({ ok: false, error: 'leaderboard not configured' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const difficulty = DIFFICULTIES.find((d) => d === body?.difficulty);
  const color = ['White', 'Black'].find((c) => c === body?.color);
  if (!difficulty || !color) return NextResponse.json({ ok: false, error: 'invalid body' }, { status: 400 });
  const name = playerName(body.name);
  if (!name) return NextResponse.json({ ok: false, error: 'name' }, { status: 400 });
  // The moves are played again here. The browser's own count is never trusted.
  const moves = winIn(body.game, color);
  if (moves === null) return NextResponse.json({ ok: false, error: 'game' }, { status: 400 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!allow(ip)) return NextResponse.json({ ok: false, error: 'busy' }, { status: 429 });

  try {
    const now = await board(headers, difficulty);
    const mine = now.find((s) => s.name.toLowerCase() === name.toLowerCase());
    const full = now.length >= 5 && moves >= now[now.length - 1].moves;
    // only games that make the board are written, so the table cannot fill with junk
    if ((mine && mine.moves <= moves) || (!mine && full)) return NextResponse.json({ ok: true, scores: now });

    const entry: Score = { name, moves, difficulty, color, playedAt: new Date().toISOString() };
    const res = await fetch(AIRTABLE_API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        records: [{ fields: { Name: name, Moves: moves, Difficulty: difficulty, Color: color, PlayedAt: entry.playedAt } }],
      }),
    });
    if (!res.ok) throw new Error(`Airtable ${res.status} ${await res.text().catch(() => '')}`);
    return NextResponse.json({ ok: true, scores: topScores([...now, entry].sort((a, b) => a.moves - b.moves)) });
  } catch (e) {
    console.error('chess-leaderboard POST', e);
    return NextResponse.json({ ok: false, error: 'could not save score' }, { status: 502 });
  }
}
