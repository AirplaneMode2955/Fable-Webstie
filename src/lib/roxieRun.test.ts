import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The rules live inline in the hosted page. Pull them out and play them here.
const html = readFileSync(join(process.cwd(), 'public/arcade/roxie-run/index.html'), 'utf8');
const scope: Record<string, any> = {};
new Function('self', html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1])(scope);
const E = scope.RoxieRun;

const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const DT = 1 / 60;

/** A plain player: jumps what is on the ground, crawls under what hangs. */
function steer(s: any) {
  const ahead = s.obs.filter((o: any) => o.x + E.KINDS[o.k].w / 2 > s.dogX - 10);
  const o = ahead[0];
  if (!o) return;
  const b = E.KINDS[o.k];
  if (b.lo) E.crawl(s, o.x - b.w / 2 - s.dogX < s.speed * 0.25);
  else {
    E.crawl(s, false);
    if (s.y === 0 && !s.low && o.x - s.dogX < s.speed * 0.38 && o.x > s.dogX) E.press(s);
  }
}

function play(view: number, seed: number, seconds: number, plain = true) {
  const s = E.start(E.create(view, seeded(seed), plain));
  const seen = new Set<string>();
  for (let i = 0; i < seconds * 60 && s.state === 'run'; i++) {
    s.obs.forEach((o: any) => o.x < s.dogX && seen.add(o.k));
    steer(s);
    E.step(s, DT);
  }
  return { s, seen };
}
const scene = (k: string, dx = 40, over = {}) => {
  const s = Object.assign(E.start(E.create(800, seeded(1), true)), { next: 1e9 }, over);
  s.obs = [{ k, x: s.dogX + dx + E.KINDS[k].w / 2 }];
  return s;
};
const run = (s: any, seconds: number) => {
  const ev: string[] = [];
  for (let i = 0; i < seconds * 60; i++) ev.push(...E.step(s, DT));
  return ev;
};

describe('Roxie Run', () => {
  it.each([480, 800])('everything can be cleared at every speed without power-ups (view %i)', (view) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const r = play(view, seed, 180);
      expect(r.s.state, `seed ${seed} at ${E.metres(r.s)} m near ${JSON.stringify(r.s.obs[0])}`).toBe('run');
      expect(r.s.speed).toBe(r.s.top);
      r.seen.forEach((k) => seen.add(k));
    }
    expect([...seen].sort()).toEqual(Object.keys(E.KINDS).sort());
  });

  it('every kind is used by a place, and nothing hits a player who does nothing except by contact', () => {
    const used = new Set(E.PLACES.flatMap((p: any) => p.kinds));
    expect([...used].sort()).toEqual(Object.keys(E.KINDS).sort());
    for (const k of Object.keys(E.KINDS)) {
      const s = scene(k);
      run(s, 1.5);
      expect(s.state, k).toBe('over');
    }
  });

  it('crawling clears what hangs, and does not clear what stands', () => {
    for (const [k, b] of Object.entries<any>(E.KINDS)) {
      const s = scene(k, 90);
      E.crawl(s, true);
      run(s, 1.5);
      expect(s.state, k).toBe(b.lo ? 'run' : 'over');
    }
  });

  it('a quick swipe is enough: she stays down until she is out from under', () => {
    const s = scene('arch', 60);
    E.crawl(s, true);
    E.step(s, DT);
    E.crawl(s, false);
    run(s, 1.5);
    expect(s.state).toBe('run');
    expect(s.low).toBe(false);
  });

  it('crawling in the air dives back down', () => {
    const s = scene('arch', 5000);
    E.press(s);
    run(s, 0.1);
    expect(s.y).toBeLessThan(-30);
    E.crawl(s, true);
    run(s, 0.2);
    expect([s.y, s.low]).toEqual([0, true]);
  });

  it('the tennis ball saves one crash', () => {
    const s = scene('cactus', 40, { ball: true });
    expect(run(s, 1)).toContain('saved');
    expect([s.state, s.ball]).toEqual(['run', false]);
    s.obs = [{ k: 'cactus', x: s.dogX + 200 }];
    run(s, 2);
    expect(s.state).toBe('over');
  });

  it('zoomies smash through things, hop pits, and wear off gently', () => {
    for (const k of Object.keys(E.KINDS)) {
      const s = scene(k, 40, { zoom: E.ZOOM });
      const ev = run(s, 1);
      expect(s.state, k).toBe('run');
      if (!E.KINDS[k].pit) expect(ev, k).toContain('smash');
    }
    const s = scene('cactus', 5000, { zoom: 0.01 });
    E.step(s, DT);
    expect(s.zoom).toBe(0);
    expect(s.safe).toBeGreaterThan(0.5);
  });

  it('treats turn up in a normal run', () => {
    const ev: string[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const s = E.start(E.create(800, seeded(seed)));
      for (let i = 0; i < 60 * 60 && s.state === 'run'; i++) { steer(s); ev.push(...E.step(s, DT)); }
    }
    expect(ev).toEqual(expect.arrayContaining(['bone', 'ball', 'sock', 'place', 'crawl']));
  });

  it('restarts clean, and holding jumps higher than tapping', () => {
    const again = E.start(play(800, 1, 20).s);
    expect([again.state, again.dist, again.got, again.obs.length, again.zoom, again.ball]).toEqual(['run', 0, 0, 0, 0, false]);
    const peak = (hold: boolean) => {
      const s = scene('hydrant', 5000);
      let top = 0;
      E.press(s);
      if (!hold) E.release(s);
      for (let i = 0; i < 50; i++) { E.step(s, DT); top = Math.min(top, s.y); }
      return -top;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) + 30);
    expect(peak(false)).toBeGreaterThan(E.KINDS.cart.h);
  });
});
