import { NextRequest, NextResponse } from 'next/server';
import { BOARD_SIZE, COURSES, boardName, packCard, toPar, unpackCard, type Row } from '../../../lib/golfRecords';

export const dynamic = 'force-dynamic';

const TABLE = 'https://api.airtable.com/v0/app3bMurOKZmdWma0/tblq7ZBNkNNl56NSf';

function auth() {
  const token = process.env.AIRTABLE_API_KEY;
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : null;
}

/** The best scores on one course, leaving out any ticked Hidden in Airtable. */
async function top(course: number, headers: Record<string, string>, fresh: boolean): Promise<Row[]> {
  const q = new URLSearchParams({
    maxRecords: String(BOARD_SIZE),
    filterByFormula: `AND({Course}='${COURSES[course]}',NOT({Hidden}))`,
    'sort[0][field]': 'ToPar', 'sort[0][direction]': 'asc',
    'sort[1][field]': 'PlayedAt', 'sort[1][direction]': 'asc',
  });
  const res = await fetch(`${TABLE}?${q}`, fresh ? { headers, cache: 'no-store' } : { headers, next: { revalidate: 30 } });
  if (!res.ok) throw new Error(`Airtable ${res.status}`);
  const data = await res.json();
  return (data.records ?? []).map((r: { fields: Record<string, unknown> }) => ({
    n: boardName(r.fields.Name) ?? 'PLAYER', r: Number(r.fields.ToPar ?? 0), ...unpackCard(r.fields.Card),
  }));
}

export async function GET() {
  const headers = auth();
  if (!headers) return NextResponse.json({ ok: false, error: 'not configured' });
  try {
    const ids = Object.keys(COURSES).map(Number);
    const lists = await Promise.all(ids.map(k => top(k, headers, false)));
    return NextResponse.json({ ok: true, courses: Object.fromEntries(ids.map((k, i) => [k, lists[i]])) });
  } catch (e) {
    console.error('golf-records GET', e);
    return NextResponse.json({ ok: false, error: 'unavailable' });
  }
}

export async function POST(request: NextRequest) {
  const headers = auth();
  if (!headers) return NextResponse.json({ ok: false, error: 'not configured' }, { status: 503 });
  const body = await request.json().catch(() => null);
  const course = Number(body?.course);
  const rel = toPar(course, body?.holes, body?.scores);
  if (rel === null) return NextResponse.json({ ok: false, error: 'card' }, { status: 400 });
  const name = boardName(body.name);
  if (!name) return NextResponse.json({ ok: false, error: 'name' }, { status: 400 });

  try {
    const now = await top(course, headers, true), card = packCard(body.holes, body.scores);
    const same = now.findIndex(q => q.n === name && packCard(q.h, q.s) === card);
    if (same >= 0) return NextResponse.json({ ok: true, at: same, scores: now });
    const found = now.findIndex(q => rel < q.r), at = found < 0 ? now.length : found;
    // only scores that make the board are written, so the table cannot be flooded with junk
    if (at >= BOARD_SIZE) return NextResponse.json({ ok: true, at: -1, scores: now });
    const res = await fetch(TABLE, {
      method: 'POST', headers,
      // typecast lets the first score on a new course add its name to the Course list
      body: JSON.stringify({ typecast: true, records: [{ fields: { Name: name, Course: COURSES[course], ToPar: rel, Card: card, PlayedAt: new Date().toISOString() } }] }),
    });
    if (!res.ok) throw new Error(`Airtable ${res.status} ${await res.text().catch(() => '')}`);
    const scores = [...now];
    scores.splice(at, 0, { n: name, r: rel, h: body.holes, s: body.scores });
    return NextResponse.json({ ok: true, at, scores: scores.slice(0, BOARD_SIZE) });
  } catch (e) {
    console.error('golf-records POST', e);
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 502 });
  }
}
