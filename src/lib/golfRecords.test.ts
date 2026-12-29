import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../app/api/golf-records/route';

const holes = [0, 1, 2, 3, 4, 5, 6, 7, 8], par = [4, 3, 5, 4, 3, 4, 5, 3, 4];
const row = (n: string, r: number) => ({ fields: { Name: n, ToPar: r, Card: '' } });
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
    expect(Object.keys(d.courses).sort()).toEqual(['10', '20', '6', '7', '9']);
    expect(d.courses[9][0]).toMatchObject({ n: 'AMY', r: -2 });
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
