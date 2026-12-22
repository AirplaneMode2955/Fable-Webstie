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

function play(view: number, seed: number, seconds: number, jumps = true) {
  const s = E.start(E.create(view, seeded(seed)));
  const seen = new Set<string>();
  for (let i = 0; i < seconds * 60 && s.state === 'run'; i++) {
    const o = s.obs.find((q: any) => q.x > s.dogX);
    if (o) seen.add(o.k);
    if (jumps && o && s.y === 0 && o.x - s.dogX < s.speed * 0.4) E.press(s);
    E.step(s, 1 / 60);
  }
  return { s, seen };
}

describe('Roxie Run', () => {
  it.each([480, 800])('every obstacle can be cleared at every speed (view %i)', (view) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const r = play(view, seed, 180);
      expect(r.s.state, `seed ${seed} at ${E.metres(r.s)} m`).toBe('run');
      expect(r.s.speed).toBe(r.s.top);
      expect(r.s.got).toBeGreaterThan(0);
      r.seen.forEach((k) => seen.add(k));
    }
    expect([...seen].sort()).toEqual(Object.keys(E.KINDS).sort());
  });

  it('catches Roxie if nobody jumps, and restarts clean', () => {
    const { s } = play(800, 1, 30, false);
    expect(s.state).toBe('over');
    const again = E.start(s);
    expect([again.state, again.dist, again.got, again.obs.length]).toEqual(['run', 0, 0, 0]);
  });

  it('holding jumps higher than tapping', () => {
    const peak = (hold: boolean) => {
      const s = E.start(E.create(800, seeded(1)));
      let top = 0;
      E.press(s);
      if (!hold) E.release(s);
      for (let i = 0; i < 50; i++) { E.step(s, 1 / 60); top = Math.min(top, s.y); }
      return -top;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) + 30);
    expect(peak(false)).toBeGreaterThan(E.KINDS.cart.h);
  });
});
