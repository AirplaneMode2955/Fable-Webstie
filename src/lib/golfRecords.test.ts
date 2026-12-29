import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../app/api/golf-records/route';
import { WEEKLY, bossWin, openDays, openWeeks, readTrick, trickCard, trickRank, packCard, parFor, weekHoles } from './golfRecords';

const holes = [0, 1, 2, 3, 4, 5, 6, 7, 8], par = [4, 3, 5, 4, 3, 4, 5, 3, 4];
const row = (n: string, r: number, more: object = {}) => ({ fields: { Name: n, ToPar: r, Card: '', Course: 'Utah Open', ...more } });
const week = openWeeks()[0], hs = weekHoles(week), wpar = hs.map((n, i) => parFor(WEEKLY, n, i)!);
const wrow = (n: string, r: number) => row(n, r, { Course: 'Weekly', Card: packCard(hs, wpar) });
// a win over the last head: birdies to match, two eagles to get ahead, over with 1 to play
const bh = [0, 2];
for (const p of [4, 3, 4, 4, 3, 4]) for (let n = 0; n < 20; n++) if (!bh.includes(1000 + n * 10) && parFor(30, 1000 + n * 10, 0) === p) { bh.push(1000 + n * 10); break; }
const bpar = bh.map((n, i) => parFor(30, n, i)!);
let rows: ReturnType<typeof row>[] = [], writes: any[] = [];
const send = (b: unknown) => POST(new Request('http://x/api', { method: 'POST', body: JSON.stringify(b) }) as any).then(r => r.json());
const card = (d: number, name = 'JETT') => ({ course: 9, name, holes, scores: par.map((p, i) => (i < Math.abs(d) ? p + Math.sign(d) : p)) });

beforeEach(() => {
  rows = []; writes = [];
  vi.stubEnv('AIRTABLE_API_KEY', 'test');
  vi.stubGlobal('fetch', vi.fn(async (_u: string, o: any) => {
    if (o?.method === 'POST') { writes.push(JSON.parse(o.body).records[0].fields); return new Response('{}'); }
    return new Response(JSON.stringify({ records: rows }));
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('golf records route', () => {
  it('lists every course', async () => {
    rows = [row('AMY', -2)];
    const d = await (await GET()).json();
    expect(Object.keys(d.courses).sort()).toEqual(['10', '20', '6', '7', '8', '9']);
    expect(d.courses[9][0]).toMatchObject({ n: 'AMY', r: -2 });
    expect(d.courses[6]).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('keeps the Weekly to one line per player, and last week apart', async () => {
    rows = [wrow('AMY', -4), wrow('AMY', -2), wrow('BO', 1), row('OLD', -9, { Course: 'Weekly', Card: packCard(weekHoles(week + 5), wpar) })];
    const d = await (await GET()).json();
    expect(d.weeks[week].map((q: any) => q.n)).toEqual(['AMY', 'BO']);
    rows.pop();
    const play = (r: number, name: string, w = week) => send({ course: WEEKLY, week: w, name, holes: hs, scores: wpar.map((p, i) => (i < Math.abs(r) ? p + Math.sign(r) : p)) });
    expect(await play(-3, 'AMY')).toMatchObject({ ok: true, at: 0 });
    expect(writes).toHaveLength(0);
    const up = await play(-6, 'BO');
    expect(up).toMatchObject({ ok: true, at: 0 });
    expect(up.scores.map((q: any) => q.n)).toEqual(['BO', 'AMY']);
    expect(writes[0]).toMatchObject({ Course: 'Weekly', ToPar: -6 });
    expect((await play(-6, 'CY', week + 9)).error).toBe('over');
    expect((await send({ course: WEEKLY, week, name: 'CY', holes, scores: par })).error).toBe('card');
  });
  it('hands out one ghost: the best Weekly round that has its shots', async () => {
    const shot = '0,0,0,0,0,a,b,c,d', g = wpar.map(() => shot).join('!');
    rows = [wrow('AMY', -4), wrow('BO', -2), wrow('CY', 1)];
    (rows[1] as any).fields.Card = packCard(hs, wpar, g); (rows[2] as any).fields.Card = packCard(hs, wpar, g);
    const d = await (await GET()).json();
    expect(d.weeks[week].map((q: any) => q.g ?? null)).toEqual([null, g, null]);
    const sent = await send({ course: WEEKLY, week, name: 'DEE', holes: hs, scores: wpar.map((p, i) => (i < 6 ? p - 1 : p)), ghost: g });
    expect(sent.scores[0]).toMatchObject({ n: 'DEE', g });
    expect(String(writes[0].Card).endsWith('|' + g)).toBe(true);
    writes.length = 0;
    await send({ course: WEEKLY, week, name: 'EVE', holes: hs, scores: wpar.map((p, i) => (i < 7 ? p - 1 : p)), ghost: '<b>|x' });
    expect(String(writes[0].Card)).toBe(packCard(hs, wpar.map((p, i) => (i < 7 ? p - 1 : p))));
  });
  it('lists people who beat the last head once each, first one first', async () => {
    const good = { course: 'boss', name: 'JETT', holes: bh, scores: bpar.map((p, i) => p - (i < 2 ? 2 : 1)) };
    expect(bossWin(good.holes, good.scores)).toEqual({ rel: -10, say: '2 AND 1' });
    rows = [row('BO', -9, { Course: 'Beat the Boss', PlayedAt: '2026-12-30T00:00:00Z' }), row('AMY', -8, { Course: 'Beat the Boss', PlayedAt: '2026-12-29T00:00:00Z' })];
    expect((await (await GET()).json()).boss.map((q: any) => q.n)).toEqual(['AMY', 'BO']);
    expect(await send(good)).toMatchObject({ ok: true, at: 2 });
    expect(writes[0]).toMatchObject({ Name: 'JETT', Course: 'Beat the Boss', ToPar: -10 });
    expect(await send({ ...good, name: 'amy' })).toMatchObject({ ok: true, at: 0 });
    expect((await send({ ...good, scores: bpar.map(p => p - 1) })).error).toBe('card');
    rows = Array.from({ length: 12 }, (_, i) => row('P' + i, -9, { Course: 'Beat the Boss', PlayedAt: new Date().toISOString() }));
    expect((await send(good)).error).toBe('busy');
    expect(writes).toHaveLength(1);
  });
  it('keeps a trick shot board for each day, one line per name', async () => {
    const day = openDays()[0], shot = (n: string, d: number, b: number, at = day) => row(n, d * 10 + b, { Course: 'Trick Shot', Card: trickCard(at, d, b) });
    rows = [shot('AMY', 40, 2), shot('AMY', 60, 1), shot('BO', 300, 5), shot('OLD', 0, 1, day + 7)];
    const g = await (await GET()).json();
    expect(g.trick[day]).toEqual([{ n: 'AMY', d: 40, b: 2 }, { n: 'BO', d: 300, b: 5 }]);
    expect(Object.values(g.courses).flat()).toEqual([]);
    const post = (name: string, d: number, b = 1, at = day) => send({ course: 'trick', day: at, d, b, name });
    expect(await post('AMY', 55)).toMatchObject({ ok: true, at: 0 });
    expect(writes).toHaveLength(0);
    const up = await post('BO', 40, 1);
    expect(up.trick.map((q: any) => q.n)).toEqual(['BO', 'AMY']);
    expect(up.at).toBe(0);
    expect(writes[0]).toMatchObject({ Name: 'BO', Course: 'Trick Shot', ToPar: 401 });
    expect((await post('CY', 10, 1, day + 7)).error).toBe('over');
    for (const [d, b] of [[-1, 1], [9999, 1], [3.5, 1], [10, 0], [10, 6], ['0', 1]]) expect((await post('CY', d as number, b as number)).ok).toBe(false);
    rows = Array.from({ length: 10 }, (_, i) => shot('P' + i, 20 + i, 1));
    expect(await post('CY', 500)).toMatchObject({ ok: true, at: -1 });
    expect(writes).toHaveLength(1);
    expect(trickRank(0, 1)).toBe(1);
    expect(readTrick('day12|40.3')).toEqual({ day: 12, d: 40, b: 3 });
    expect(readTrick('week12|40.3')).toBeNull();
  });
  it('works out the score itself and saves a new record', async () => {
    rows = [row('AMY', -1), row('BO', 3)];
    const d = await send({ ...card(-3), rel: -40 });
    expect(d).toMatchObject({ ok: true, at: 0 });
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ Name: 'JETT', Course: 'Utah Open', ToPar: -3 });
  });
  it('does not write scores that miss the board, bad cards or rude names', async () => {
    rows = [-5, -4, -3, -2, -1].map(r => row('A', r));
    expect(await send(card(0))).toMatchObject({ ok: true, at: -1 });
    expect((await send({ ...card(-3), scores: [1] })).ok).toBe(false);
    expect((await send(card(-6 as number, 'shit'))).error).toBe('name');
    expect((await send('nope')).ok).toBe(false);
    expect(writes).toHaveLength(0);
  });
  it('stays quiet when storage is missing or down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 500 })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await (await GET()).json()).ok).toBe(false);
    expect((await send(card(-1))).ok).toBe(false);
    vi.stubEnv('AIRTABLE_API_KEY', '');
    expect((await (await GET()).json()).error).toBe('not configured');
  });
});
