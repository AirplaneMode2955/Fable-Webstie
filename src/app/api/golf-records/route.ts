import { NextRequest, NextResponse } from 'next/server';
import {
  BOARD_SIZE, BOSS, BOSS_HOURLY, BOSS_SIZE, COURSES, TRICK, TRICK_SIZE, WEEKLY, WEEKLY_SIZE,
  boardName, bossWin, cardGhost, ghostOf, openDays, openWeeks, packCard, readTrick, toPar, trickCard, trickRank, unpackCard, weekHoles, type Row, type Trick, type Winner,
} from '../../../lib/golfRecords';

export const dynamic = 'force-dynamic';

const TABLE = 'https://api.airtable.com/v0/app3bMurOKZmdWma0/tblq7ZBNkNNl56NSf';

type Rec = { fields: Record<string, unknown> };

function auth() {
  const token = process.env.AIRTABLE_API_KEY;
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : null;
}

/* A week is recognized by its nine holes, which start every card. */
const weekCard = (w: number) => `FIND('${weekHoles(w).join('.')}|',{Card}&'')=1`;

/** Rows that match a formula, best score first, leaving out any ticked Hidden in Airtable. */
async function rows(formula: string, headers: Record<string, string>, fresh: boolean, max = 100): Promise<Rec[]> {
  const out: Rec[] = [];
  let offset = '';
  do {
    const q = new URLSearchParams({
      filterByFormula: `AND(NOT({Hidden}),${formula})`, pageSize: String(Math.min(100, max)), maxRecords: String(max),
      'sort[0][field]': 'ToPar', 'sort[0][direction]': 'asc',
      'sort[1][field]': 'PlayedAt', 'sort[1][direction]': 'asc',
      ...(offset ? { offset } : {}),
    });
    const res = await fetch(`${TABLE}?${q}`, fresh ? { headers, cache: 'no-store' } : { headers, next: { revalidate: 30 } });
    if (!res.ok) throw new Error(`Airtable ${res.status}`);
    const data = await res.json();
    out.push(...(data.records ?? []));
    offset = data.offset ?? '';
  } while (offset && out.length < max);
  return out;
}

const toRow = (r: Rec): Row => ({ n: boardName(r.fields.Name) ?? 'PLAYER', r: Number(r.fields.ToPar ?? 0), ...unpackCard(r.fields.Card) });
const toWeekly = (r: Rec): Row => { const g = cardGhost(r.fields.Card); return { ...toRow(r), ...(g ? { g } : {}) }; };
/** The Weekly keeps one line per name, their best. Rows arrive best first. */
const oneEach = (l: Row[]) => l.filter((q, i) => l.findIndex(p => p.n === q.n) === i).slice(0, WEEKLY_SIZE);
/** Only the best round that has its shots sends them along: that is the ghost everybody races, and the rest would just be weight. */
const oneGhost = (l: Row[]) => { const k = l.findIndex(q => q.g); return l.map(({ g, ...q }, i) => (i === k ? { ...q, g } : q)); };

const trickDay = (day: number) => `FIND('day${day}|',{Card}&'')=1`;
/** One day's closest shots, one line per name. Rows arrive best first. */
const tricks = (l: Rec[], day: number): Trick[] => l
  .flatMap(r => { const q = readTrick(r.fields.Card); return q && q.day === day ? [{ n: boardName(r.fields.Name) ?? 'PLAYER', d: q.d, b: q.b }] : []; })
  .filter((q, i, a) => a.findIndex(p => p.n === q.n) === i).slice(0, TRICK_SIZE);

function winners(l: Rec[]): Winner[] {
  const seen = new Set<string>();
  return l
    .map(r => ({ ...toRow(r), at: String(r.fields.PlayedAt ?? '') }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .filter(q => !seen.has(q.n) && seen.add(q.n))
    .map(q => ({ n: q.n, say: bossWin(q.h, q.s)?.say ?? '', r: q.r, at: q.at.slice(0, 10) }));
}

export async function GET() {
  const headers = auth();
  if (!headers) return NextResponse.json({ ok: false, error: 'not configured' });
  try {
    const now = openWeeks(), weeks = [...new Set([...now, ...now.map(w => w - 1)])].filter(w => w > 0), days = openDays();
    // One request for the lot: Airtable allows five a second for the whole base.
    const all = await rows(`OR(AND({Course}!='${COURSES[WEEKLY]}',{Course}!='${TRICK}'),${[...weeks.map(weekCard), ...days.map(trickDay)].join(',')})`, headers, false, 2000);
    const on = (name: string) => all.filter(r => r.fields.Course === name);
    const ids = Object.keys(COURSES).map(Number).filter(k => k !== WEEKLY), weekly = on(COURSES[WEEKLY]).map(toWeekly);
    return NextResponse.json({
      ok: true,
      courses: Object.fromEntries(ids.map(k => [k, on(COURSES[k]).slice(0, BOARD_SIZE).map(toRow)])),
      weeks: Object.fromEntries(weeks.map(w => [w, oneGhost(oneEach(weekly.filter(q => q.h.join() === weekHoles(w).join())))])),
      boss: winners(on(BOSS)),
      trick: Object.fromEntries(days.map(d => [d, tricks(on(TRICK), d)])),
    });
  } catch (e) {
    console.error('golf-records GET', e);
    return NextResponse.json({ ok: false, error: 'unavailable' });
  }
}

async function write(headers: Record<string, string>, fields: Record<string, unknown>) {
  const res = await fetch(TABLE, {
    method: 'POST', headers,
    // typecast lets the first score on a new course add its name to the Course list
    body: JSON.stringify({ typecast: true, records: [{ fields: { ...fields, PlayedAt: new Date().toISOString() } }] }),
  });
  if (!res.ok) throw new Error(`Airtable ${res.status} ${await res.text().catch(() => '')}`);
}

/** Add someone to the list of people who beat the last head. */
async function bossPost(body: { holes: number[]; scores: number[] }, name: string, headers: Record<string, string>) {
  const win = bossWin(body.holes, body.scores);
  if (!win) return NextResponse.json({ ok: false, error: 'card' }, { status: 400 });
  const list = await rows(`{Course}='${BOSS}'`, headers, true, BOSS_SIZE), now = winners(list), at = now.findIndex(q => q.n === name);
  if (at >= 0) return NextResponse.json({ ok: true, at, boss: now });
  // it should take hours to get here, so a burst of winners is somebody typing them in
  const hour = Date.now() - 36e5, burst = list.filter(r => Date.parse(String(r.fields.PlayedAt)) > hour).length;
  if (list.length >= BOSS_SIZE || burst >= BOSS_HOURLY) return NextResponse.json({ ok: false, error: 'busy' }, { status: 429 });
  await write(headers, { Name: name, Course: BOSS, ToPar: win.rel, Card: packCard(body.holes, body.scores) });
  return NextResponse.json({ ok: true, at: now.length, boss: [...now, { n: name, say: win.say, r: win.rel, at: new Date().toISOString().slice(0, 10) }] });
}

/** Closest to the pin today. */
async function trickPost(body: { day: number; d: number; b: number }, score: number, name: string, headers: Record<string, string>) {
  const now = tricks(await rows(`{Course}='${TRICK}',${trickDay(body.day)}`, headers, true, 300), body.day), key = (q: Trick) => q.d * 10 + q.b;
  const same = now.findIndex(q => q.n === name && key(q) <= score);
  if (same >= 0) return NextResponse.json({ ok: true, at: same, trick: now });
  const rest = now.filter(q => q.n !== name), below = rest.findIndex(q => score < key(q)), at = below < 0 ? rest.length : below;
  if (at >= TRICK_SIZE) return NextResponse.json({ ok: true, at: -1, trick: now });
  await write(headers, { Name: name, Course: TRICK, ToPar: score, Card: trickCard(body.day, body.d, body.b) });
  rest.splice(at, 0, { n: name, d: body.d, b: body.b });
  return NextResponse.json({ ok: true, at, trick: rest.slice(0, TRICK_SIZE) });
}

export async function POST(request: NextRequest) {
  const headers = auth();
  if (!headers) return NextResponse.json({ ok: false, error: 'not configured' }, { status: 503 });
  const body = await request.json().catch(() => null);
  const boss = body?.course === 'boss', trick = body?.course === 'trick', course = Number(body?.course), week = Number(body?.week), weekly = course === WEEKLY;
  if (weekly && !openWeeks().includes(week)) return NextResponse.json({ ok: false, error: 'over' }, { status: 400 });
  if (trick && !openDays().includes(body.day)) return NextResponse.json({ ok: false, error: 'over' }, { status: 400 });
  const rel = boss ? 0 : trick ? trickRank(body.d, body.b) : toPar(course, body?.holes, body?.scores, week);
  if (rel === null) return NextResponse.json({ ok: false, error: 'card' }, { status: 400 });
  const name = boardName(body.name);
  if (!name) return NextResponse.json({ ok: false, error: 'name' }, { status: 400 });

  try {
    if (boss) return await bossPost(body, name, headers);
    if (trick) return await trickPost(body, rel, name, headers);
    const size = weekly ? WEEKLY_SIZE : BOARD_SIZE, ghost = weekly ? ghostOf(body.ghost, body.scores) : '', card = packCard(body.holes, body.scores);
    const found = (await rows(weekly ? `{Course}='${COURSES[course]}',${weekCard(week)}` : `{Course}='${COURSES[course]}'`, headers, true, weekly ? 300 : size)).map(weekly ? toWeekly : toRow);
    const now = weekly ? oneEach(found) : found;
    const same = now.findIndex(q => q.n === name && (weekly ? q.r <= rel : packCard(q.h, q.s) === card));
    if (same >= 0) return NextResponse.json({ ok: true, at: same, scores: oneGhost(now) });
    const rest = weekly ? now.filter(q => q.n !== name) : now;
    const below = rest.findIndex(q => rel < q.r), at = below < 0 ? rest.length : below;
    // only scores that make the board are written, so the table cannot be flooded with junk
    if (at >= size) return NextResponse.json({ ok: true, at: -1, scores: oneGhost(now) });
    await write(headers, { Name: name, Course: COURSES[course], ToPar: rel, Card: packCard(body.holes, body.scores, ghost) });
    const scores: Row[] = [...rest];
    scores.splice(at, 0, { n: name, r: rel, h: body.holes, s: body.scores, ...(ghost ? { g: ghost } : {}) });
    return NextResponse.json({ ok: true, at, scores: oneGhost(scores.slice(0, size)) });
  } catch (e) {
    console.error('golf-records POST', e);
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 502 });
  }
}
