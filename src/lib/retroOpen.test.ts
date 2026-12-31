import { boardName, bossWin, cardGhost, ghostOf, packCard, toPar, unpackCard, weekHoles } from './golfRecords';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The rules live inline in the hosted page. Pull them out and play them here.
const html = readFileSync(join(process.cwd(), 'public/arcade/retro-open/index.html'), 'utf8');
const scope: Record<string, any> = {};
new Function('self', html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1])(scope);
const E = scope.RetroOpen;

const calmShot = (n: number, over: object, perks: string[] = []) => {
  const m = E.start(n, E.seeded(1), perks);
  m.wind = { mph: 0, a: 0 };
  return Object.assign(m, over);
};
/** Follow the caddie, with a given timing error, until the hole is over. */
function playHole(n: number, seed: number, wobble: number, readsWind = false) {
  const rng = E.seeded(seed);
  const m = E.start(n, rng, []);
  let guard = 0;
  while (m.state !== 'done' && guard++ < 20) {
    const o = E.suggest(m);
    if (readsWind && o.club !== E.PUTTER && !E.isChip(m, o.club)) {
      const push = (E.ring(m, o.club, o.dist) / 5) * m.wind.mph;
      const x = Math.sin(o.aim) * o.dist - Math.sin(m.wind.a) * push, y = Math.cos(o.aim) * o.dist - Math.cos(m.wind.a) * push;
      o.aim = Math.atan2(x, y);
      o.dist = Math.min(E.reach(m, o.club), Math.hypot(x, y));
    }
    expect(E.canUse(m, o.club)).toBe(true);
    expect(o.dist).toBeLessThanOrEqual(E.reach(m, o.club) + 1e-6);
    E.shoot(m, { ...o, acc: (rng() * 2 - 1) * wobble });
    E.run(m);
    expect(['aim', 'done']).toContain(m.state);
    if (m.state === 'aim') expect([E.WATER, E.OUT]).not.toContain(m.lie);
  }
  expect(m.state).toBe('done');
  return m.strokes;
}

describe('Retro Open', () => {
  it('has a tee, a green and a dry pin on every hole', () => {
    expect(E.HOLES.length).toBe(20);
    for (const h of E.HOLES) {
      expect(E.surfAt(h, 0, 0), h.name).toBe(E.TEE);
      expect(E.surfAt(h, h.green[0], h.green[1]), h.name).toBe(E.GREEN);
      // the hardest slope still lets a ball come to rest
      expect(Math.hypot(h.slope[0], h.slope[1]) * 1.3 * 1.35).toBeLessThan(E.SURF[E.GREEN].mu);
    }
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])('hole %i always finishes, however badly it is played', (n) => {
    for (const w of [0, 0.3, 1]) for (let s = 1; s <= 4; s++) {
      const k = playHole(n, s, w);
      expect(k).toBeGreaterThan(0);
      expect(k).toBeLessThanOrEqual(E.HOLES[n].par * 2);
    }
  });

  it('good timing scores clearly better than bad timing', () => {
    const total = (w: number) => {
      let t = 0;
      for (let n = 0; n < 9; n++) for (let s = 1; s <= 5; s++) t += playHole(n, s, w);
      return t / 5;
    };
    expect(total(0.05)).toBeLessThan(total(0.7) - 3);
  });

  it('a flush shot with no wind lands on the target, and wind moves it one ring per 5 mph', () => {
    const shot = (mph: number) => {
      const m = calmShot(0, {});
      m.wind = { mph, a: Math.PI / 2 };
      E.shoot(m, { club: 0, dist: 250, aim: 0, acc: 0 });
      E.run(m);
      return m.landed;
    };
    expect(shot(0).x).toBeCloseTo(0, 1);
    expect(Math.abs(shot(0).y - 250)).toBeLessThan(1);
    expect(shot(10).x / E.ring(calmShot(0, {}), 0, 250)).toBeCloseTo(2, 0);
  });

  it('missing left goes left, missing right goes right, and better timing earns more spin', () => {
    const hit = (acc: number) => {
      const m = calmShot(0, {});
      E.shoot(m, { club: 3, dist: 160, aim: 0, acc });
      const meter = m.meter;
      E.run(m);
      return { x: m.landed.x, meter };
    };
    expect(hit(-0.6).x).toBeLessThan(-5);
    expect(hit(0.6).x).toBeGreaterThan(5);
    expect(hit(0).meter).toBeGreaterThan(hit(0.6).meter);
  });

  it('spin bends the ball and changes how it runs', () => {
    const hit = (x: number, y: number) => {
      const m = calmShot(0, {});
      E.shoot(m, { club: 4, dist: 130, aim: 0, acc: 0 });
      E.run(m, () => E.spinCtl(m, x, y));
      return m;
    };
    expect(hit(1, 0).landed.x).toBeGreaterThan(4);
    expect(hit(-1, 0).landed.x).toBeLessThan(-4);
    expect(hit(0, 1).y).toBeGreaterThan(hit(0, -1).y + 3);
  });

  it('a straight putt at a sensible speed drops, and a hammered one does not', () => {
    const putt = (dist: number) => {
      const m = calmShot(0, { x: 8, y: 342, lie: E.GREEN });
      E.shoot(m, { club: E.PUTTER, dist, aim: 0, acc: 0 });
      E.run(m);
      return m.state;
    };
    expect(putt(3.8)).toBe('done');
    expect(putt(30)).toBe('aim');
  });

  it('a draw starts right, a fade starts left, and both finish on the target', () => {
    const hit = (shape: number) => {
      const m = calmShot(0, {});
      E.shoot(m, { club: 2, dist: 190, aim: 0, acc: 0, shape });
      let mid = 0;
      E.run(m, () => { if (!m.bounces && Math.abs(m.y - 95) < 2) mid = m.x; });
      return { mid, x: m.landed.x, y: m.landed.y, roll: m.y - m.landed.y };
    };
    const draw = hit(-1), fade = hit(1);
    expect(draw.mid).toBeGreaterThan(3);
    expect(fade.mid).toBeLessThan(-3);
    for (const s of [draw, fade]) {
      expect(Math.abs(s.x)).toBeLessThan(1.5);
      expect(Math.abs(s.y - 190)).toBeLessThan(3);
    }
    expect(draw.roll).toBeGreaterThan(fade.roll + 3);
  });

  it('a badly timed swing is a mishit you can name, and it costs distance or direction', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) for (const acc of [-0.95, -0.6, 0.6, 0.95]) {
      const m = E.start(0, E.seeded(seed), []);
      m.wind = { mph: 0, a: 0 };
      E.shoot(m, { club: 0, dist: 260, aim: 0, acc });
      const { flub } = m;
      seen.add(flub);
      E.run(m);
      const at = m.landed ?? m;
      if (flub === 'top' || flub === 'fat') expect(at.y).toBeLessThan(150);
      if (flub === 'hook') expect(at.x).toBeLessThan(-15);
      if (flub === 'slice') expect(at.x).toBeGreaterThan(15);
      if (flub === 'shank') expect(at.x).toBeGreaterThan(20);
    }
    expect([...seen].sort()).toEqual(['fat', 'hook', 'shank', 'slice', 'top']);
  });

  it('the distances on the club label are what a flush shot does', () => {
    for (const club of [0, 3, 6]) {
      const m = calmShot(0, {}), o = { club, dist: E.reach(m, club), aim: 0, shape: 0 };
      const p = E.plan(m, o);
      expect(m.strokes).toBe(0);
      E.shoot(m, { ...o, acc: 0 });
      E.run(m);
      expect(p.total).toBeCloseTo(Math.hypot(m.x, m.y), 1);
    }
  });

  it('the caddie pace and the drawn line make putts on every green', () => {
    for (const h of E.HOLES) for (const [dx, dy] of [[-5, -6], [5, -5], [3, 6], [-4, 4]]) {
      const m = E.start(h.n, E.seeded(1), []);
      Object.assign(m, { x: h.green[0] + dx, y: h.green[1] + dy, lie: E.GREEN });
      const dist = E.puttPace(m, E.pinAim(m));
      let best = { d: 9, aim: 0 };
      for (let a = -0.6; a <= 0.6; a += 0.004) {
        const aim = E.pinAim(m) + a;
        const d = Math.min(...E.puttPath(m, aim, dist).map((p: number[]) => Math.hypot(p[0] - h.green[0], p[1] - h.green[1])));
        if (d < best.d) best = { d, aim };
      }
      E.shoot(m, { club: E.PUTTER, dist, aim: best.aim, acc: 0 });
      E.run(m);
      expect(m.state, `${h.name} ${dx},${dy}`).toBe('done');
      expect(m.strokes, `${h.name} ${dx},${dy}`).toBe(1);
    }
  });

  it('inside a foot is a tap-in that still counts', () => {
    const m = calmShot(0, { x: 8, y: 344.1, lie: E.GREEN });
    E.shoot(m, { club: E.PUTTER, dist: 0.65, aim: 0, acc: 0 });
    E.run(m);
    expect([m.state, m.gimme, m.strokes]).toEqual(['done', 1, 2]);
  });

  it('every round is a new tour with mountains and desert in it', () => {
    let seen: number[] = [], last = '';
    for (let s = 0; s < 60; s++) {
      const kind = s % 2 ? 9 : 3;
      const { holes } = E.round(kind, s * 7 + 1, seen);
      expect(new Set(holes).size).toBe(kind);
      const lands = holes.map((n: number) => E.land(n));
      expect(lands).toContain('mountain');
      expect(lands).toContain('desert');
      expect(E.sum(holes.map((n: number) => E.HOLES[n].par))).toBe(kind === 9 ? 36 : 12);
      expect(holes.join()).not.toBe(last);
      last = holes.join();
      seen = seen.concat(holes).slice(-14);
    }
  });

  it('back to back quick rounds do not repeat a hole', () => {
    for (let s = 0; s < 40; s++) {
      const a = E.round(3, s, []).holes, b = E.round(3, s + 500, a).holes;
      expect(b.filter((n: number) => a.includes(n))).toEqual([]);
    }
  });

  const holeAt = (place: string) => E.HOLES.findIndex((h: any) => h.place === place);

  it('a high tee carries farther and still lands where you aim', () => {
    const n = holeAt('LITTLE COTTONWOOD'), m = calmShot(n, {});
    expect(m.z).toBe(32);
    expect(E.reach(m, 6)).toBeGreaterThan(E.CLUBS[6].carry + 5);
    E.shoot(m, { club: 6, dist: 170, aim: 0, acc: 0 });
    E.run(m);
    expect(Math.abs(m.landed.y - 170)).toBeLessThan(4);
  });

  it('you can fly through the arch but not through its legs', () => {
    const n = holeAt('ARCHES');
    const hit = (aim: number) => {
      const m = calmShot(n, {});
      m.H.trees2 && (m.H = { ...m.H, trees2: [] });
      E.shoot(m, { club: 0, dist: 260, aim, acc: 0 });
      let rock = false;
      E.run(m, () => { rock ||= m.ev.some((e: any) => e.k === 'rock'); });
      return { y: m.y, rock: rock || m.ev.some((e: any) => e.k === 'rock') };
    };
    expect(hit(0)).toMatchObject({ rock: false });
    expect(hit(0).y).toBeGreaterThan(240);
    const leg = hit(Math.atan2(13.5, 165));
    expect(leg.rock).toBe(true);
    expect(leg.y).toBeLessThan(165);
  });

  it('the putting bar tells the truth about where the ball stops', () => {
    for (const h of E.HOLES) for (const k of [0.6, 1, 1.5]) {
      const m = E.start(h.n, E.seeded(1), []);
      Object.assign(m, { x: h.green[0] - 4, y: h.green[1] - 6, z: 0, lie: E.GREEN });
      const aim = E.pinAim(m) + 0.12, dist = E.puttPace(m, aim), tell = E.puttTell(m, aim, dist * k);
      expect(tell.say).toBe(k === 1 ? 'good' : k < 1 ? 'short' : tell.say);
      if (k > 1) expect(['firm', 'hard']).toContain(tell.say);
      const x0 = m.x, y0 = m.y;
      E.shoot(m, { club: E.PUTTER, dist, aim, acc: 0, over: k });
      let far = 0;
      E.run(m, () => { far = Math.max(far, (m.x - x0) * Math.sin(aim) + (m.y - y0) * Math.cos(aim)); });
      if (m.state !== 'done' && !m.lip) expect(Math.abs(far - tell.far)).toBeLessThan(0.35);
    }
  });

  it('the shading on the green falls the way the ball rolls', () => {
    for (const h of E.HOLES) for (const [dx, dy] of [[0, 0], [5, 3], [-4, 6]]) {
      const x = h.green[0] + dx, y = h.green[1] + dy, s = E.slopeAt(h, x, y), l = Math.hypot(s.x, s.y), e = 0.05;
      const drop = (E.heightAt(h, x, y) - E.heightAt(h, x + (s.x / l) * e, y + (s.y / l) * e)) / e;
      expect(drop).toBeCloseTo(l, 1);
    }
  });

  it('drives stay believable, even with everything helping', () => {
    const drive = (n: number, mph: number, over: number) => {
      const m = E.start(n, E.seeded(1), []);
      m.wind = { mph, a: 0 };
      m.H = { ...m.H, trees2: [], rocks: [], water: [], sand: [], stone: [], push: [], lobes: [], green: [900, 900, 5, 5] };
      E.shoot(m, { club: 0, dist: E.reach(m, 0), aim: 0, acc: 0, over });
      E.run(m);
      return m.y;
    };
    expect(drive(0, 0, 1)).toBeGreaterThan(255);
    expect(drive(0, 0, 1)).toBeLessThan(285);
    for (const h of E.HOLES) expect(drive(h.n, 15, 1.5), h.place).toBeLessThan(360);
  });

  it('every club is a clear step from the next', () => {
    const m = calmShot(0, {});
    for (let c = 0; c < 6; c++) expect(E.reach(m, c) - E.reach(m, c + 1)).toBeGreaterThanOrEqual(24);
  });

  it('the landing spot shown in flight is where the ball comes down', () => {
    for (const n of [0, 2, 9, 12]) {
      const m = E.start(n, E.seeded(3), []);
      m.H = { ...m.H, trees2: [], rocks: [] };
      E.shoot(m, { club: 3, dist: 150, aim: 0.05, acc: 0.1, shape: 1 });
      for (let i = 0; i < 60; i++) E.step(m, 1 / 120);
      const before = [m.x, m.y, m.z, m.ev.length], f = E.forecast(m);
      expect([m.x, m.y, m.z, m.ev.length]).toEqual(before);
      E.run(m);
      expect(Math.hypot(m.landed.x - f.x, m.landed.y - f.y)).toBeLessThan(0.5);
    }
  });

  it('water costs a stroke and drops on dry land; the skipper gets across', () => {
    const go = (ball: string | null, dist: number) => {
      const m = calmShot(1, {});
      E.shoot(m, { club: 4, dist, aim: 0, acc: 0, ball });
      E.run(m);
      return m;
    };
    const wet = go(null, 100);
    expect(wet.strokes).toBe(2);
    expect(wet.lie).not.toBe(E.WATER);
    expect(go('skip', 100).ev.map((e: any) => e.k)).toContain('skip');
  });

  it('a mulligan puts everything back, water penalty and all', () => {
    const m = calmShot(1, { rec: { putts: 0, gir: 0, fw: null, drive: 0 } });
    m.rng = E.dice(5, 0);
    const u = JSON.parse(JSON.stringify(E.mark(m))); // it has to survive a closed tab
    const shot = { club: 4, dist: 100, aim: 0, acc: 0 };
    E.shoot(m, shot);
    E.run(m);
    m.rec.putts = 9;
    expect(m.strokes).toBe(2);
    E.rewind(m, u);
    expect(m).toMatchObject({ x: 0, y: 0, z: m.H.drop || 0, lie: E.TEE, strokes: 0, state: 'aim', gimme: 0, ball: null });
    expect(m.near).toBeUndefined();
    expect(m.rec.putts).toBe(0);
    expect(m.ev).toEqual([]);
    expect(E.shoot(m, { ...shot, dist: 145 })).toBe(true);
    // a tap-in can come back too
    const p = calmShot(0, { x: 8, y: 344.1, lie: E.GREEN });
    const v = E.mark(p);
    E.shoot(p, { club: E.PUTTER, dist: 0.65, aim: 0, acc: 0 });
    E.run(p);
    expect(p.gimme).toBe(1);
    E.rewind(p, v);
    expect([p.state, p.strokes, p.gimme, p.y]).toEqual(['aim', 0, 0, 344.1]);
  });

  it('one mulligan a round, old bags are converted, and past Dailies stay as they were', () => {
    expect(E.round(9, 1).bag).toEqual({ mulligan: 1, skip: 1, rocket: 1 });
    expect(E.daily(3).bag.mulligan).toBe(0);
    expect(E.daily(4).bag.mulligan).toBe(1);
    expect(Object.keys(E.BALLS)).toEqual(['skip', 'rocket']); // birdies never pay a mulligan
    expect(E.fixBag({ bag: { sticky: 3, skip: 0, rocket: 2 } }).bag).toEqual({ mulligan: 2, skip: 0, rocket: 2 });
    expect(E.fixBag({ daily: 3, bag: { sticky: 1, skip: 1, rocket: 1 } }).bag.mulligan).toBe(0);
    const R = E.round(9, 1);
    E.take(R, 'bag');
    expect(R.bag).toEqual({ mulligan: 2, skip: 3, rocket: 3 });
  });

  it('every putt has to be timed: green comes and goes, but there is always time to hit it', () => {
    for (const ft of [3, 6, 10, 20, 35]) for (const n of [0, 5, 8, 14]) {
      const h = E.HOLES[n], m = calmShot(n, { x: h.green[0], y: h.green[1] - ft / 3, lie: E.GREEN });
      if (E.surfAt(h, m.x, m.y) !== E.GREEN) continue;
      const aim = E.pinAim(m), pace = E.puttPace(m, aim);
      let good = 0;
      for (let p = 0.01; p <= 1.6; p += 0.01) if (E.puttTell(m, aim, pace * p).say === 'good') good++;
      const ms = good / 160 * E.puttTime(ft / 3) * 1000;
      expect(ms, `${ft} ft on ${h.name}`).toBeGreaterThan(130);
      expect(ms, `${ft} ft on ${h.name}`).toBeLessThan(620);
    }
  });

  it('Roxie only suggests a trick ball that is in the bag and helps', () => {
    let skip = 0, rocket = 0, quiet = 0;
    for (const h of E.HOLES) for (let y = 0; y < h.len; y += 60) {
      const m = calmShot(h.n, y ? { x: 0, y, z: 0, lie: E.surfAt(h, 0, y) } : {});
      if ([E.WATER, E.OUT, E.GREEN].includes(m.lie)) continue;
      const t = E.ballTip(m, { skip: 1, rocket: 1 });
      expect(E.ballTip(m, { skip: 0, rocket: 0 })).toBeNull();
      expect([m.strokes, m.state]).toEqual([0, 'aim']); // thinking about it is not hitting it
      if (t === 'skip') skip++; else if (t === 'rocket') rocket++; else quiet++;
    }
    expect(skip).toBeGreaterThan(0);
    expect(rocket).toBeGreaterThan(0);
    expect(quiet).toBeGreaterThan((skip + rocket) * 2);
  });

  it('upgrades do what they say', () => {
    const base = calmShot(0, {});
    expect(E.reach(calmShot(0, {}, ['dog']), 0)).toBeCloseTo(E.reach(base, 0) * 1.1);
    expect(E.zones(calmShot(0, {}, ['soft']), 0).perfect).toBeGreaterThan(E.zones(base, 0).perfect);
    expect(E.cupR(calmShot(0, {}, ['cup']))).toBeGreaterThan(E.cupR(base));
    expect(E.ring(calmShot(0, {}, ['wind']), 0, 250)).toBeCloseTo(E.ring(base, 0, 250) / 2);
    expect(E.reach(calmShot(0, { lie: E.DEEP }, ['mud']), 3)).toBe(E.reach(calmShot(0, { lie: E.FAIRWAY }), 3));
  });

  it('the field is beatable but not soft, and the leaderboard adds up', () => {
    const wins: number[] = [];
    for (let s = 0; s < 200; s++) wins.push(Math.min(...((R: any) => R.pros.map((p: any) => E.sum(p.sc) - E.parOf(R, 9)))(E.round(9, s))));
    wins.sort((a, b) => a - b);
    expect(wins[100]).toBeGreaterThanOrEqual(-8);
    expect(wins[100]).toBeLessThanOrEqual(-5);
    const R = E.round(9, 5);
    R.mine = [3, 2];
    const b = E.board(R);
    expect(b).toHaveLength(16);
    expect(b.find((r: any) => r.me).rel).toBe(-2);
    b.slice(1).forEach((r: any, i: number) => expect(r.rel).toBeGreaterThanOrEqual(b[i].rel));
    expect(new Set(E.offers(R)).size).toBe(3);
  });

  /** Turn a chip until its line covers the cup, the way a careful player would. */
  const readChip = (m: any) => {
    const pin = E.pinOf(m.H);
    let aim = E.pinAim(m), dist = E.chipPace(m, E.WEDGE, aim);
    for (let k = 0; k < 4; k++) {
      let best = [9, 0];
      for (const p of E.chipPath(m, { club: E.WEDGE, dist, aim }).path) {
        const d = Math.hypot(p[0] - pin[0], p[1] - pin[1]);
        if (d < best[0]) best = [d, Math.atan2(p[0] - m.x, p[1] - m.y)];
      }
      aim += E.pinAim(m) - best[1];
      dist = E.chipPace(m, E.WEDGE, aim);
    }
    return { club: E.WEDGE, dist, aim };
  };

  it('a well struck chip can go in, but usually does not, and a poor read rarely does', () => {
    const rng = E.seeded(11);
    const rate = (readError: number) => {
      let made = 0, n = 0;
      for (let h = 0; h < 20; h++) {
        const H = E.HOLES[h];
        for (let a = 0; a < 6.2; a += 0.9) {
          const x = H.green[0] + Math.sin(a) * 21, y = H.green[1] + Math.cos(a) * 21;
          if (E.surfAt(H, x, y) !== E.ROUGH) continue;
          const at = () => Object.assign(E.start(h, E.seeded(h + 1), []), { x, y, z: 0, lie: E.ROUGH, strokes: 1, H: { ...H, trees2: [] }, rng });
          const o = readChip(at());
          for (let i = 0; i < 12; i++) {
            const m = at();
            E.shoot(m, { ...o, aim: o.aim + (rng() + rng() - 1) * readError, acc: 0.04 });
            E.run(m);
            n++;
            if (m.state === 'done' && !m.gimme) made++;
          }
        }
      }
      return made / n;
    };
    const good = rate(0.05), poor = rate(0.25);
    expect(good).toBeGreaterThan(0.08);
    expect(good).toBeLessThan(0.3);
    expect(poor).toBeLessThan(good * 0.7);
  });

  it('every daily hole has a tee, a dry pin on a green that holds, and always finishes', () => {
    const ids = [...E.FANTASY.keys()].map((i: number) => 100 + i * 10).concat([...E.HOLES.keys()].map((i: number) => E.NASTY + i * 10));
    expect(E.FANTASY).toHaveLength(30);
    for (const base of ids) for (let v = 0; v < 4; v++) {
      const H = E.hole(base + v), pin = E.pinOf(H);
      expect(E.surfAt(H, 0, 0), H.name).toBe(E.TEE);
      expect(E.surfAt(H, pin[0], pin[1]), `${H.name} ${v}`).toBe(E.GREEN);
      expect(Math.hypot(H.slope[0], H.slope[1]) * 1.3 * 1.35).toBeLessThan(E.ground(H, E.GREEN).mu);
      expect(playHole(base + v, v + 1, 0.4)).toBeLessThanOrEqual(H.par * 2);
    }
  });

  it('the closers are hard but someone who reads the wind can make par', () => {
    for (let i = 0; i < E.FANTASY.length; i++) {
      const par = E.hole(100 + i * 10).par, s: number[] = [];
      for (let k = 0; k < 16; k++) s.push(playHole(100 + i * 10 + (k % 4), k + 1, 0.25, true));
      expect(Math.min(...s), E.FANTASY[i].name).toBeLessThanOrEqual(par);
    }
  });

  it('the coast is six ocean holes with a pro shop at the turn, and pros to beat', () => {
    const R = E.round(E.COURSE, 5, []);
    expect(R.holes.map((n: number) => E.hole(n).name)).toEqual(['GULL ROCK', 'CLIFFHANGER', 'THE COVE', 'LONG TIDE', 'SEA STACK', 'LAST LIGHT']);
    expect(R.pros.every((p: any) => p.sc.length === 6)).toBe(true);
    R.mine = [3, 4, 4];
    expect(E.shopAt(R)).toBe(true);
    for (const n of R.holes) expect(E.hole(n).cliff).toBeGreaterThan(0);
  });

  it('everyone gets the same three holes, and the closer follows the weekday', () => {
    expect(E.dayOf(2026, 11, 28)).toBe(1);
    expect(E.hole(E.daily(1).holes[2]).name).toBe('MOON SHOT'); // a Monday
    const nasty: number[] = [];
    for (let d = 1; d <= 68; d++) {
      expect(E.daily(d)).toEqual(E.daily(d));
      nasty.push(Math.floor(E.daily(d).holes[0] / 10));
      const wild = (day: number) => E.daily(day).holes.slice(1).map((n: number) => Math.floor(n / 10));
      expect(wild(d + 7)[1]).toBe(wild(d)[1]);
      // no fantasy hole twice in a day or two days running
      expect(new Set([...wild(d), ...wild(d + 1)]).size).toBe(4);
    }
    expect(new Set(nasty.slice(0, 17)).size).toBe(17);
  });

  it('a scorecard survives the trip through a link, and a doctored one does not', () => {
    const cards = [{ id: 'AB23', name: 'Jett', s: [4, 5, 4], ft: 31 }, { id: 'QQ77', name: "Izzy <b>'s", s: [3, 4, 3], ft: 8 }];
    const code = E.pack(3, cards);
    expect(encodeURIComponent(code)).toBe(code);
    expect(E.unpack(code)).toEqual({ day: 3, cards: [{ ...cards[0], name: 'JETT' }, { ...cards[1], name: 'IZZY BS' }] });
    expect(E.unpack(code.replace('.4.5.4.', '.2.2.2.'))).toBeNull();
    for (const bad of ['', 'x', '3', '_', code.slice(0, -4)]) expect(E.unpack(bad)).toBeNull();
    expect(E.unpack(E.pack(3, [{ ...cards[0], s: [0, 5, 4] }]))).toBeNull();
    expect(E.unpack(E.pack(3, [{ ...cards[0], s: [4, 5] }]))).toBeNull();
  });

  it('low score wins the daily, and closer shots settle a tie', () => {
    const r = E.rank([{ id: 'A', s: [4, 5], ft: 9 }, { id: 'B', s: [5, 4], ft: 4 }, { id: 'C', s: [3, 5], ft: 90 }]);
    expect(r.map((c: any) => c.id)).toEqual(['C', 'B', 'A']);
    expect(r.map((c: any) => c.pos)).toEqual([1, 2, 3]);
  });

  it('the result booked at the swing is where the ball really finishes, penalties included', () => {
    let wet = 0, spun = 0;
    for (const n of [0, 2, 5, 9, 14, 16]) for (let s = 1; s <= 25; s++) {
      const m = E.start(n, E.seeded(s), []);
      const o = { ...E.suggest(m), acc: ((s * 37) % 100) / 50 - 1 };
      m.rng = E.dice(s * 101);
      const booked = E.outcome(m, o);
      expect(m.strokes).toBe(0); // looking ahead leaves the real ball alone
      E.shoot(m, o);
      if (s % 2) {
        // spin it for a while, let go, and book it again from the air
        for (let i = 0; i < 60; i++) { E.spinCtl(m, 1, -1); E.step(m, 1 / 120); }
        E.spinCtl(m, 0, 0);
        const again = E.outcome(m);
        E.run(m);
        expect([again.x, again.y, again.strokes]).toEqual([m.x, m.y, m.strokes]);
        spun++;
      } else {
        E.run(m);
        expect([booked.x, booked.y, booked.lie, booked.strokes, booked.done]).toEqual([m.x, m.y, m.lie, m.strokes, m.state === 'done' ? 1 : 0]);
        if (booked.strokes > 1) wet++;
      }
    }
    expect(wet).toBeGreaterThan(3);
    expect(spun).toBeGreaterThan(20);
  });

  it('pays tokens for holes and only sells what you can afford', () => {
    const pay = (s: number, par: number, chip = false) => E.wages(s, par, chip).reduce((a: number, p: [string, number]) => a + p[1], 0);
    expect([pay(6, 4), pay(4, 4), pay(3, 4), pay(2, 4), pay(1, 3), pay(3, 4, true)]).toEqual([1, 1, 2, 4, 11, 3]);
    const w = E.wallet(null);
    expect(E.buy(w, 'party')).toBe(false);
    for (let i = 0; i < 4; i++) E.bank(w, E.wages(4, 4));
    expect(w).toMatchObject({ tokens: 4, holes: 4 });
    expect(E.wear(w, 'party')).toBe(false);
    expect(E.buy(w, 'party')).toBe(true);
    expect(E.buy(w, 'party')).toBe(false);
    expect(w.tokens).toBe(0);
    E.wear(w, 'party');
    expect(w.wear.hat).toBe('party');
    E.wear(w, 'party');
    expect(w.wear.hat).toBeUndefined();
  });

  it('hands out milestone costumes once, at the right hole, and never sells them', () => {
    const w = E.wallet(null), got: [number, string][] = [];
    for (let i = 1; i <= 520; i++) for (const id of E.bank(w, E.wages(5, 4))) got.push([i, id]);
    expect(got).toEqual([[5, 'divot'], [10, 'ball'], [25, 'oldtimer'], [50, 'bigfoot'], [75, 'flag'], [100, 'gold'], [150, 'splits'], [200, 'goldputt'], [300, 'robot'], [500, 'halo']]);
    expect(E.buy(w, 'gold')).toBe(false);
    expect(E.nextUp(w)).toBe(null);
  });

  it('survives a broken or edited locker room save', () => {
    for (const bad of [null, 5, 'x', [], { tokens: 'lots', own: 'all', wear: 3 }, { tokens: -4, own: ['__proto__', 'nope', 7, null], wear: { hat: 'constructor' } }])
      expect(E.wallet(bad)).toMatchObject({ tokens: 0, holes: 0, own: [], wear: {} });
    // wearing something you do not own, or in the wrong place, does not stick
    expect(E.wallet({ tokens: 3, holes: 5, own: ['cone', 'cone', 'gold'], wear: { hat: 'cone', suit: 'gold', club: 'cone' } })).toEqual({ v: 2, tokens: 3, holes: 5, beat: 0, streak: 0, feats: [], own: ['cone'], wear: { hat: 'cone' }, owe: [] });
  });

  it('keeps the shop and the trophy case apart', () => {
    const rich = { ...E.wallet(null), tokens: 1e5 };
    for (const id in E.WARDROBE) {
      const it = E.WARDROBE[id];
      expect([it.cost, it.at, it.beat, it.feat, it.streak].filter(v => v !== undefined), id).toHaveLength(1);
      expect(E.owns(rich, id), id).toBe(false);
      expect(E.buy(rich, id), id).toBe(!!it.cost);
      if (!it.cost) expect(E.how(id), id).toBeTruthy();
    }
  });

  it('gives out trophies for heads, wins and rare shots, once each', () => {
    const w = E.wallet(null);
    expect(E.climb(w, 3)).toEqual([]);
    expect(E.climb(w, 0)).toEqual(['castanet']);
    expect(E.climb(w, 0)).toEqual([]);
    expect(E.feat(w, 'major')).toEqual(['jacket']);
    expect(E.feat(w, 'major')).toEqual([]);
    expect(E.feat(w, undefined)).toEqual([]);
    expect(E.wear(w, 'jacket')).toBe(true);
    expect(E.wallet(JSON.parse(JSON.stringify(w)))).toEqual(w);
    expect(E.wallet({ beat: 99, feats: ['nope', 'ace', 'ace'] })).toMatchObject({ beat: 22, feats: ['ace'] });
    expect(E.feats(1, 3, false, 0)).toEqual(['ace']);
    expect(E.feats(3, 5, false, 45)).toEqual(['eagle', 'bomb']);
    expect(E.feats(4, 4, true, 0)).toEqual(['chip']);
    expect(E.feats(4, 4, false, 29)).toEqual([]);
  });

  it('match play alone cannot buy most of the shop', () => {
    const wall = E.LADDER.reduce((a: number, _: string, i: number) => a + E.rungPay(i, i), 0);
    const shop = Object.values<any>(E.WARDROBE).reduce((a, q) => a + (q.cost || 0), 0);
    expect(wall).toBeLessThan(shop / 3);
  });

  it('random 9 is nine different holes from everywhere, with pro shop stops', () => {
    const seen = new Set<number>();
    for (let s = 0; s < 60; s++) {
      const R = E.round(E.WILD, s, []), base = R.holes.map((n: number) => (n < 100 ? n : n - (n % 10)));
      expect(new Set(base).size).toBe(9);
      base.forEach((n: number) => seen.add(n));
      R.mine = [4, 4, 4];
      expect(E.shopAt(R)).toBe(true);
    }
    expect(seen.size).toBe(E.HOLES.length + E.FANTASY.length);
  });

  it('playoff holes are short, fresh and change every time', () => {
    for (const kind of [3, 9, E.COURSE, E.WILD]) for (let s = 0; s < 30; s++) {
      const R = E.round(kind, s, []), l = [1, 2, 3].map(k => E.encore(R, k));
      expect(new Set(l).size).toBe(3);
      expect(E.encore(R, 1)).toBe(l[0]);
      for (const n of l) { expect(E.hole(n).par).toBeLessThan(5); if (kind !== E.COURSE) expect(R.holes).not.toContain(n); }
    }
  });

  it('a playoff ends only when nobody left can change it', () => {
    const f = (strokes: number, done = false) => ({ strokes, done });
    expect(E.standoff(null, 2, [f(2)]).say).toBe('play');
    expect(E.standoff(null, 3, [f(3, true)]).say).toBe('lose');
    expect(E.standoff(null, 2, [f(3, true)]).say).toBe('play');
    expect(E.standoff(3, 3, [f(2)]).say).toBe('play');
    expect(E.standoff(3, 3, [f(3)]).say).toBe('win');
    expect(E.standoff(3, 3, [f(3, true), f(4, true)])).toMatchObject({ say: 'tie', level: [f(3, true)] });
    expect(E.standoff(4, 4, [f(3, true), f(2)]).say).toBe('lose');
  });

  it('rivals in a playoff play like pros, not robots', () => {
    let t = 0, n = 0;
    for (let k = 0; k < 120; k++) {
      const id = E.encore({ seed: k * 37 + 1, kind: 9, holes: [] }, 1), m = E.start(id, E.seeded(k + 1), []);
      for (let g = 0; m.state !== 'done' && g < 14; g++) { m.rng = E.dice(k * 991 + g * 7919); E.shoot(m, E.rivalShot(m, E.PROS[k % 15], m.rng)); E.run(m); }
      expect(m.state).toBe('done');
      t += Math.min(m.strokes, m.H.par * 2) - m.H.par; n++;
    }
    expect(t / n).toBeGreaterThan(-0.75);
    expect(t / n).toBeLessThan(0.3);
  });

  it('keeps the five best records and only lets a better score on', () => {
    let l: any[] = [];
    for (const r of [2, -1, 0, 5, 3]) l = E.enter(l, r, 'a').l;
    expect(l.map(q => q.r)).toEqual([-1, 0, 2, 3, 5]);
    expect(E.enter(l, 5, 'b').at).toBe(-1);
    expect(E.enter(l, -1, 'b').at).toBe(1);
    const beat = E.enter(l, -3, '<b>x');
    expect(beat.at).toBe(0);
    expect(beat.l).toHaveLength(5);
    expect(beat.l[0].n).not.toMatch(/[<>]/);
    expect(E.records('junk')).toEqual([]);
    expect(E.records([{ n: '<img>', r: 1 }, { r: 'x' }, null])[0].n).not.toMatch(/[<>]/);
  });

  it('keeps the card behind a record and throws out broken ones', () => {
    const c = { h: [0, 110, 3], s: [4, 5, 3] };
    expect(E.enter([], 1, 'A', c).l[0]).toMatchObject(c);
    for (const bad of [{ h: [0], s: [4, 4] }, { h: [999], s: [4] }, { h: [0], s: ['<img>'] }, { h: ['x'], s: [4] }, { h: 5, s: 5 }])
      expect(E.records([{ n: 'A', r: 1, ...bad }])).toEqual([{ n: 'A', r: 1 }]);
  });

  it('the Weekly is the same nine for everyone, here and on the server, and changes on Mondays', () => {
    expect([1, 7, 8, 14, 15].map(E.weekOf)).toEqual([1, 1, 2, 2, 3]);
    const seen = new Set<string>();
    for (let w = 1; w <= 300; w++) {
      const h = E.weekHoles(w);
      expect(h).toEqual(weekHoles(w));
      expect(h).toHaveLength(9);
      expect(new Set(h.map(E.stampId)).size).toBe(9);
      seen.add(h.join());
      const R = E.weekRound(w), par = h.map((n: number) => E.hole(n).par);
      expect(R).toEqual(E.weekRound(w));
      expect(toPar(E.WEEK, h, par, w)).toBe(0);
      expect(toPar(E.WEEK, h, par, w + 1)).toBeNull();
      expect(E.shopAt({ ...R, mine: [4, 4, 4] })).toBe(false);
      expect(E.hole(E.encore(R, 1)).par).toBeLessThan(5);
    }
    expect(seen.size).toBe(300);
  });

  it('the server can tell a real win over the duck from a made up one', () => {
    for (let s = 0; s < 200; s++) {
      const R = E.matchRound(E.DUCK, s * 7919 + 3), par = (n: number) => E.hole(n).par, h = R.holes;
      // halve eight with birdies, then an eagle on the last
      const even = h.map((n: number) => par(n) - 1), won = [...even.slice(0, 8), par(h[8]) - 2];
      expect(bossWin(h, won), String(h)).toMatchObject({ say: '1 UP' });
      expect(bossWin(h, even)).toBeNull();
      const x = E.encore(R, 1), y = E.encore(R, 2);
      expect(bossWin([...h, x, y], [...even, par(x) - 1, par(y) - 2])).toMatchObject({ say: '1 UP' });
      expect(bossWin(h.slice(1), won.slice(1))).toBeNull();
    }
  });

  it('the 19th hole can be finished, and secrets stay secret until found', () => {
    for (let s = 1; s < 8; s++) expect(playHole(E.BAR, s, 0.3)).toBeLessThanOrEqual(8);
    const hush = Object.keys(E.WARDROBE).filter(k => E.WARDROBE[k].secret), w = E.wallet(null);
    expect(hush).toHaveLength(5);
    for (const k of hush) {
      expect(E.shelf(k)).toBe('secret');
      expect(E.owns(w, k)).toBe(false);
      expect(E.feat(w, E.WARDROBE[k].feat)).toEqual([k]);
      expect(E.owns(w, k)).toBe(true);
    }
  });

  it('the Major is the same hard nine for everyone', () => {
    const a = E.round(E.MAJOR, 1, []), b = E.round(E.MAJOR, 999, []);
    expect(a.holes).toEqual(E.MAJORS);
    expect(b.holes).toEqual(a.holes);
    expect(b.seed).toBe(a.seed);
    expect(b.pros).not.toEqual(a.pros);
    expect(a.holes.every((n: number) => E.hole(n).nasty)).toBe(true);
    expect(E.shopAt({ ...a, mine: [4, 4, 4] })).toBe(false);
    for (const k of [1, 2]) { const n = E.encore(a, k); expect(E.hole(n).nasty).toBe(1); expect(a.holes).not.toContain(n); }
  });

  it('match play scores holes like real match play', () => {
    const st = E.matchState;
    expect(st([])).toMatchObject({ say: 'ALL SQUARE', over: false });
    expect(st([1])).toMatchObject({ say: '1 UP', over: false });
    expect(st([1, 1])).toMatchObject({ say: '2 AND 1', over: true, win: true });
    expect(st([-1, -1])).toMatchObject({ over: true, win: false });
    expect(st([1, 0, 0])).toMatchObject({ say: '1 UP', over: true, win: true });
    expect(st([1, -1, 0])).toMatchObject({ over: false, left: 0 });
    expect(st([1, -1, 0, 0, -1])).toMatchObject({ over: true, win: false });
  });

  it('every head has a home course and a game, and no two in a row play the same way', () => {
    expect(E.HOME).toHaveLength(E.DUCK);
    expect(new Set(E.HOME.map((q: any) => q.at)).size).toBe(E.DUCK);
    expect(new Set(E.HOME.map((q: any) => q.game))).toEqual(new Set(Object.keys(E.GAMES)));
    const key = (q: any) => q.game + (q.pool || q.mix.flat()).join();
    for (let i = 1; i < E.DUCK; i++) expect(key(E.HOME[i])).not.toBe(key(E.HOME[i - 1]));
    for (let i = 0; i < E.DUCK; i++) {
      const q = E.HOME[i], n = (q.mix || q.pars || { length: q.n }).length, seen = new Set<string>();
      for (let k = 0; k < 60; k++) {
        const R = E.matchRound(i, k * 7717 + 3);
        expect(R.holes, q.at).toHaveLength(n);
        expect(new Set(R.holes.map(E.stampId)).size, q.at).toBe(n);
        if (q.pars) expect(R.holes.map((h: number) => E.hole(h).par)).toEqual(q.pars);
        if (q.game === 'pin') for (const h of R.holes) expect(E.hole(h).par, q.at).toBe(3);
        if (q.game === 'drive') for (const h of R.holes) expect(E.hole(h).par, q.at).toBeGreaterThan(3);
        // extra holes exist and never repeat the one just played
        for (let p = 1; p < 6; p++) expect(E.hole(E.encore(R, p)), q.at).toBeTruthy();
        expect(E.stampId(E.encore(R, 1))).not.toBe(E.stampId(R.holes[n - 1]));
        if (q.game === 'pin') expect(E.hole(E.encore(R, 1)).par).toBe(3);
        seen.add(R.holes.map(E.stampId).sort().join());
      }
      // a rematch is a different set of holes, not the same ones in a new order
      expect(seen.size, q.at).toBeGreaterThan(8);
    }
  });

  it('skins are worth 1, 2 and 3, a halved hole rolls over, and the last hole always matters', () => {
    const st = (res: number[]) => E.matchState(res, 3, 'skins');
    expect(st([])).toMatchObject({ say: 'SKINS 0-0', over: false, next: 1 });
    expect(st([1])).toMatchObject({ say: 'SKINS 1-0', over: false, next: 2 });
    expect(st([0])).toMatchObject({ over: false, next: 3 });
    expect(st([1, 1])).toMatchObject({ say: 'SKINS 3-0', over: false, next: 3 });
    expect(st([1, 1, -1])).toMatchObject({ say: 'SKINS 3-3', over: false, next: 1 });
    expect(st([1, 1, -1, 1])).toMatchObject({ over: true, win: true });
    expect(st([-1, 0, 1])).toMatchObject({ say: 'SKINS 5-1', over: true, win: true });
    expect(st([1, 0, -1])).toMatchObject({ over: true, win: false });
    expect(st([0, 0, 0])).toMatchObject({ over: false, next: 7 });
  });

  it('one-swing games go to the nearest ball, or the longest one in play', () => {
    const pin = (x: number, y: number, strokes = 1) => Object.assign(E.start(1, E.seeded(1), []), { x, y, strokes });
    const [px, py] = E.pinOf(E.hole(1));
    expect(E.oneWin('pin', pin(px, py + 2), pin(px, py + 5))).toBe(1);
    expect(E.oneWin('pin', pin(px, py + 5), pin(px, py + 2))).toBe(-1);
    expect(E.oneWin('pin', pin(px, py + 1, 2), pin(px, py + 30))).toBe(-1); // two strokes means it went in the water
    expect(E.oneWin('pin', pin(px, py, 2), pin(px, py, 2))).toBe(0);
    const drive = (y: number, lie: number) => Object.assign(E.start(18, E.seeded(1), []), { x: 0, y, lie, strokes: 1 });
    expect(E.oneWin('drive', drive(250, E.FAIRWAY), drive(290, E.ROUGH))).toBe(1);
    expect(E.oneWin('drive', drive(250, E.FAIRWAY), drive(290, E.FAIRWAY))).toBe(-1);
    // one swing and it is over: no tap-in moves the ball, and a rival finishes in play most of the time
    let ok = 0;
    for (let k = 0; k < 20; k++) {
      const R = E.matchRound(1, k * 31 + 1), m = Object.assign(E.TWIST(E.start(R.holes[0], E.seeded(k), []), E.rules(R)), { far: E.rival(1).far });
      m.rng = E.dice(k * 97 + 5);
      E.shoot(m, E.rivalShot(m, E.rival(1), m.rng)); E.run(m);
      expect(m.gimme).toBe(0);
      if (E.driveYds(m) != null) ok++;
    }
    expect(ok).toBeGreaterThan(4);
  });

  it('a match hole nobody finished goes down as one more than the other player', () => {
    expect(E.matchCard(4, 5)).toEqual([4, 5, 0, 0]);
    expect(E.matchCard(null, 3)).toEqual([4, 3, 1, 0]);
    expect(E.matchCard(3, null)).toEqual([3, 4, 0, 1]);
    expect(E.matchCard(null, null)).toBeNull();
  });

  it('every head on the ladder is tougher and pays more than the last', () => {
    // every pro, then the duck
    expect(E.LADDER[E.DUCK]).toBe('WADDLE HAGEN');
    expect(E.LADDER.slice(0, -1).filter((n: string) => !E.TUBERS.includes(n)).sort()).toEqual(E.PROS.map((p: any) => p.name).sort());
    for (const n of E.LADDER.slice(0, -1)) expect(E.STYLE[n].txt, n).toBeTruthy();
    for (let i = 1; i < E.LADDER.length; i++) {
      expect(E.rungSkill(i)).toBeGreaterThan(E.rungSkill(i - 1));
      expect(E.rungPay(i, 0)).toBeGreaterThanOrEqual(E.rungPay(i - 1, 0));
    }
    expect(E.rungPay(3, 4)).toBe(2);
    const avg = (rung: number) => {
      let t = 0;
      for (let k = 0; k < 90; k++) {
        const st = E.rival(rung), m = Object.assign(E.start(E.matchRound(0, k * 13 + 1).holes[0], E.seeded(k + 1), []), { far: st.far });
        for (let g = 0; m.state !== 'done' && g < 16; g++) { m.rng = E.dice(k * 991 + g * 7919); E.shoot(m, E.rivalShot(m, st, m.rng)); E.run(m); }
        t += Math.min(m.strokes, m.H.par * 2) - m.H.par;
      }
      return t / 90;
    };
    // the duck has a test of his own: he birdies everything
    const [easy, mid, boss] = [0, 10, E.DUCK - 1].map(avg);
    expect(easy).toBeGreaterThan(mid + 0.2);
    expect(mid).toBeGreaterThan(boss + 0.2);
    const R = E.matchRound(0, 5);
    expect(new Set(R.holes).size).toBe(3);
  });

  it('the range is wide open and every club stays in play', () => {
    for (let n = 90; n < 93; n++) {
      const H = E.hole(n);
      expect(E.surfAt(H, 0, E.RANGE[n - 90])).toBe(E.GREEN);
      for (let y = 20; y < 300; y += 20) expect([E.WATER, E.OUT, E.SAND]).not.toContain(E.surfAt(H, 0, y));
    }
  });

  it('the shared board agrees with the game about every par', () => {
    for (const kind of [9, E.COURSE, E.WONDERS, E.NEON, E.WILD, E.MAJOR]) for (let s = 0; s < 40; s++) {
      const R = E.round(kind, s * 31 + 1, []), sc = R.holes.map((n: number) => Math.max(1, E.hole(n).par + (s % 3) - 1));
      expect(toPar(kind, R.holes, sc)).toBe(E.sum(sc) - E.parOf(R, R.holes.length));
    }
  });

  it('the tour of the wonders is the same seven stops, with the pyramid saved for a playoff', () => {
    const base = (n: number) => n - (n % 10), want = E.WONDER.map((i: number) => 100 + i * 10);
    expect(want).toHaveLength(7);
    for (let s = 0; s < 20; s++) {
      const R = E.round(E.WONDERS, s, [], 1);
      expect(R.holes.map(base)).toEqual(want);
      expect(E.parOf(R, 7)).toBe(28);
      expect(base(E.encore(R, 1))).toBe(100 + E.GIZA * 10);
      R.mine = [4, 4, 3];
      expect(E.shopAt(R)).toBe(true);
    }
    const R = E.round(E.WONDERS, 1, []), par = R.holes.map((n: number) => E.hole(n).par);
    expect(toPar(7, [...R.holes].reverse(), par)).toBeNull();
    expect(E.feat(E.wallet(null), 'wonders')).toEqual(['explorer']);
  });

  it('landmarks are solid where they are drawn and open where they are not', () => {
    const throwAt = (x: number, z: number) => {
      const m = E.start(100 + 18 * 10, E.seeded(1)), q = m.H.rocks.find((r: { m?: string }) => r.m === 'wall');
      E.shoot(m, { club: 1, dist: 100, aim: 0, acc: 0, over: 1 });
      m.ev = [];
      Object.assign(m, { x: q.x + x, y: q.y - 1, z, vx: 0, vy: 40, vz: 0, state: 'fly', lie: E.ROUGH });
      for (let i = 0; i < 8; i++) E.step(m, 1 / 120);
      return m.ev.some((e: { k: string }) => e.k === 'rock');
    };
    expect(throwAt(0, 2)).toBe(false); // the gate
    expect(throwAt(30, 2)).toBe(true); // the wall
    expect(throwAt(30, 16)).toBe(false); // over the top
  });

  it('the caddie never aims you into a landmark, and still says how far a shot goes', () => {
    for (const i of [...E.WONDER, E.GIZA]) {
      const n = 100 + i * 10, H = E.hole(n), P = H.path;
      const mid = (y: number) => { const k = P.findIndex((p: number[]) => p[1] >= y), a = P[k - 1], b = P[k]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
      const q = H.rocks.find((r: { k: string; y: number }) => r.k === 'mon' && r.y < H.green[1]);
      for (const y of [0, ...(q ? [q.y - 60, q.y - 40, q.y - 20].filter(v => v > 60) : [])]) {
        const m = E.start(n, () => 0.5);
        m.wind.mph = 0;
        if (y) Object.assign(m, { x: mid(y), y, z: 0, lie: E.ROUGH });
        const o = E.suggest(m);
        expect(Number.isFinite(E.plan(m, { ...o, shape: 0 }).carry)).toBe(true);
        const c = { ...m, ev: [], rng: () => 0.5 };
        E.shoot(c, { ...o, acc: 0, over: 1 });
        while (c.state === 'fly' && !c.bounces) E.step(c, 1 / 120);
        expect(c.ev.some((e: { k: string }) => e.k === 'rock'), `${H.name} from ${y}`).toBe(false);
      }
    }
  });

  const ALL = [...E.SETS.utahtricks, ...E.SETS.beachtricks, ...E.SETS.stamps, 100 + E.GIZA * 10, ...E.SETS.neontricks];
  it.each(ALL.map((n: number) => [E.hole(n).name, n]))('%s has a trick shot that can really be hit, once a swing', (_name, n) => {
    // any club, from the tee or a normal second shot, aimed near the target
    const H = E.hole(n), pad = (H.pads || []).find((p: { trick?: number }) => p.trick), gate = (H.rocks || []).find((r: { thru?: unknown[]; bank?: number }) => (r.thru && r.thru[5]) || r.bank);
    const to = pad || gate, tx = to.x + (to.thru ? to.thru[0] * to.w : 0), P = H.path;
    const mid = (y: number) => { const k = Math.max(1, P.findIndex((p: number[]) => p[1] >= y)), a = P[k - 1], b = P[k]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
    const spots = H.par === 3 ? [[0, 0]] : [[0, 0], ...[205, 225, 245, 262, 310].filter(y => y < P[P.length - 1][1] - 30 && y < to.y).map(y => [mid(y), y])];
    let won = 0;
    for (const [x, y] of spots) for (let c = 0; c <= E.WEDGE && !won; c++) for (let k = -7; k <= 7 && !won; k++) for (let f = 0; f < 30 && !won; f++) {
      const m = E.start(n, () => 0.5);
      m.wind.mph = 0;
      if (y) Object.assign(m, { x, y, z: 0, lie: E.FAIRWAY });
      if (!E.canUse(m, c)) continue;
      const D = Math.hypot(tx - m.x, to.y - m.y), d = D * (0.62 + f * 0.025);
      if (d > E.reach(m, c) || d < 45) continue;
      E.shoot(m, { club: c, dist: d, aim: Math.atan2(tx - m.x, to.y - m.y) + k * 0.012, acc: 0, over: 1 });
      for (let t = 0; t < 2400 && (m.state === 'fly' || m.state === 'roll'); t++) E.step(m, 1 / 60);
      const got = m.ev.filter((e: { k: string }) => e.k === 'trick').length;
      expect(got).toBeLessThanOrEqual(1);
      won += got;
    }
    expect(won).toBeGreaterThan(0);
  });

  it('a stamp belongs to the hole, whichever version of it you played', () => {
    expect([E.stampId(7), E.stampId(E.NASTY + 73), E.stampId(182)]).toEqual([7, 7, 180]);
    expect([E.SETS.utahtricks.length, E.SETS.beachtricks.length, E.SETS.stamps.length]).toEqual([20, 6, 7]);
    for (const k in E.SETS) expect(E.FEATS[k]).toBeTruthy();
  });

  it('the shared board refuses cards that could not be real', () => {
    const R = E.round(9, 5, []), par = R.holes.map((n: number) => E.hole(n).par);
    expect(toPar(9, R.holes, par)).toBe(0);
    expect(toPar(9, R.holes, par.map(() => 0))).toBeNull();
    expect(toPar(9, R.holes.slice(1), par.slice(1))).toBeNull();
    expect(toPar(9, R.holes.map(() => R.holes[0]), par)).toBeNull();
    expect(toPar(20, R.holes, par)).toBeNull();
    expect(toPar(7, R.holes, par)).toBeNull();
    expect(toPar(9, 'x', null)).toBeNull();
    expect(boardName('  jett<b> ')).toBe('JETTB');
    expect(boardName('sh1t')).toBeNull();
    expect(boardName('')).toBeNull();
    expect(unpackCard(packCard([1, 110], [4, 3]))).toEqual({ h: [1, 110], s: [4, 3] });
  });

  it('the duck match is nine holes, two par 3s and two par 5s, with a nasty finish', () => {
    for (let s = 1; s < 60; s++) {
      const R = E.matchRound(E.DUCK, s);
      expect(R.holes.map((n: number) => E.hole(n).par)).toEqual(E.DUCK9);
      expect(new Set(R.holes.map(E.stampId)).size).toBe(9);
      expect(R.holes.map((n: number) => n >= E.NASTY)).toEqual([false, false, true, true, true, true, true, true, false]);
      for (let k = 1; k < 8; k++) expect(E.hole(E.encore(R, k)).par).toBe(4);
      expect(R.holes.map(E.stampId)).not.toContain(E.stampId(E.encore(R, 1)));
    }
    expect(E.matchState([1, 0, 0], 9)).toMatchObject({ say: '1 UP', over: false, left: 6 });
    expect(E.matchState([1, 1, 1, 0, 0, 1, 0], 9)).toMatchObject({ say: '4 AND 2', over: true, win: true });
    expect(E.matchRound(3, 5).holes).toHaveLength(3);
  });

  it('a tougher field scores lower, and the Major is always the same field', () => {
    const win = (lv: number) => { let t = 0; for (let s = 0; s < 120; s++) { const R = E.round(9, s, [], lv); t += Math.min(...R.pros.map((p: any) => E.sum(p.sc))) - 36; } return t / 120; };
    const [a, b, c] = [0, 1, 2].map(win);
    expect(a).toBeGreaterThan(b + 0.5);
    expect(b).toBeGreaterThan(c + 0.5);
    expect(E.round(9, 4, [], 2).holes).toEqual(E.round(9, 4, [], 0).holes);
    expect(E.round(E.MAJOR, 4, [], 2).lv).toBe(0);
  });

  it('weather stays on Earth, off the Major, and under half the round', () => {
    const seen = new Set();
    for (const kind of [9, E.COURSE, E.WILD]) for (let s = 0; s < 150; s++) {
      const R = E.round(kind, s, []);
      expect(R.wx).toHaveLength(R.holes.length);
      expect(R.wx.filter(Boolean).length).toBeLessThanOrEqual(R.holes.length / 2);
      R.wx.forEach((w: string | null, i: number) => { if (w) { seen.add(w); expect(E.canWx(R.holes[i], w)).toBe(true); } });
    }
    expect([...seen].sort()).toEqual(['fog', 'night', 'rain']);
    expect(E.round(E.MAJOR, 3, []).wx.some(Boolean)).toBe(false);
    // day 1 and 2 were already being played before weather existed
    for (const d of [1, 2]) expect(E.daily(d).wx).toEqual([null, null, null]);
    let wet = 0;
    for (let d = 3; d < 203; d++) if (E.daily(d).wx[0]) wet++;
    expect(wet).toBeGreaterThan(30);
    expect(wet).toBeLessThan(100);
  });

  it('rain shortens the roll and the carry, night drops the wind, and every hole still finishes', () => {
    const go = (wx?: string) => { const m = E.start(0, E.seeded(4), [], wx); m.wind = { mph: 0, a: 0 }; E.shoot(m, { club: 0, dist: E.reach(m, 0), aim: 0, acc: 0, over: 1 }); E.run(m); return Math.hypot(m.x, m.y); };
    expect(go('rain')).toBeLessThan(go() - 12);
    expect(E.start(0, E.seeded(4), [], 'night').wind.mph).toBeLessThan(E.start(0, E.seeded(4), []).wind.mph);
    for (const wx of ['rain', 'night', 'fog']) for (const n of [1, 8, 17, 1083]) {
      const rng = E.seeded(n + 1), m = E.start(n, rng, [], wx);
      for (let g = 0; m.state !== 'done' && g < 20; g++) { E.shoot(m, { ...E.suggest(m), acc: (rng() * 2 - 1) * 0.3 }); E.run(m); }
      expect(m.state).toBe('done');
    }
  });

  it('a big swing is only there when the target is as far as the club goes', () => {
    const m = E.start(0, E.seeded(1), []);
    expect(E.canBig(m, { club: 0, dist: E.reach(m, 0) })).toBe(true);
    expect(E.canBig(m, { club: 0, dist: E.reach(m, 0) - 20 })).toBe(false);
  });

  it('counts days in a row, forgives today until it is over, and hands out the trophies', () => {
    expect(E.streakOf([], 5)).toEqual({ now: 0, best: 0, played: false });
    expect(E.streakOf([3, 4, 5], 5)).toEqual({ now: 3, best: 3, played: true });
    expect(E.streakOf([3, 4, 5], 6)).toEqual({ now: 3, best: 3, played: false });
    expect(E.streakOf([1, 2, 3, 4, 7], 7)).toEqual({ now: 1, best: 4, played: true });
    expect(E.streakOf([3, 4, 5], 7).now).toBe(0);
    const w = E.wallet(null);
    expect(E.keepUp(w, 2)).toEqual([]);
    expect(E.keepUp(w, 3)).toEqual(['alarm']);
    expect(E.keepUp(w, 1)).toEqual([]);
    expect(E.owns(w, 'alarm')).toBe(true);
    expect(E.keepUp(w, 30)).toEqual(['fire', 'torch', 'sun']);
    expect(E.wallet(JSON.parse(JSON.stringify(w)))).toEqual(w);
  });

  it('keeps career numbers and survives a broken save', () => {
    let s = E.track('junk', { s: 3, par: 4, putts: 1, fw: true, gir: 1, drive: 251.4, putt: 18 });
    s = E.track(s, { s: 6, par: 4, putts: 3, fw: false, gir: 0, drive: 190 });
    s = E.track(s, { s: 1, par: 3 });
    expect(s).toMatchObject({ holes: 3, birdies: 1, worse: 1, aces: 1, eagles: 1, putts: 4, puttHoles: 2, fw: 1, fwOf: 2, gir: 1, girOf: 2, drive: 251, putt: 18 });
  });

  it('knows what the last hole is worth', () => {
    const R = E.round(9, 5, []), n = 8, par = E.hole(R.holes[n]).par, lead = Math.min(...R.pros.map((p: any) => E.sum(p.sc)));
    R.i = n;
    R.mine = R.holes.slice(0, n).map((h: number) => E.hole(h).par);
    const gap = E.sum(R.mine) + par - lead; // how far behind a par would leave you
    R.mine[0] -= gap; // now a par ties and a birdie wins
    expect(E.stakes(R)).toMatchObject({ last: true, left: 1, win: par - 1, tie: par });
    expect(E.stakeSay(R, 0)).toBe('BIRDIE wins it.');
    expect(E.stakeSay(R, par - 2, true)).toBe('Sink it and you win.');
    expect(E.stakeSay(R, par - 1, true)).toBe('Sink it for a playoff.');
    expect(E.stakeSay(R, par, true)).toBe('Out of reach. Play for pride.');
  });

  it('an old save keeps its heads when the wall got longer, and the new ones are still there to beat', () => {
    const w = E.wallet({ v: 1, tokens: 9, holes: 40, beat: 3, wear: { hat: 'bubble' } });
    expect(E.LADDER[w.beat]).toBe('FILL NICKELSON');
    expect(['daily', 'bubble', 'rickety', 'fill'].map(k => E.owns(w, k))).toEqual([true, true, true, false]);
    expect(w.wear.hat).toBe('bubble');
    expect(E.owns(w, 'scarf')).toBe(false);
    expect(E.climb(w, E.LADDER.indexOf('MATT SCARF'))).toEqual(['scarf']);
    expect(E.climb(w, E.LADDER.indexOf('MATT SCARF'))).toEqual([]);
    expect(E.LADDER[w.beat]).toBe('FILL NICKELSON');
    expect(E.wallet(JSON.parse(JSON.stringify(w)))).toEqual(w);
    expect(E.wallet({ v: 1, beat: 15 }).beat).toBe(E.DUCK);
  });

  it('rivals play like who they are', () => {
    const tee = (name: string) => {
      const st = E.rival(E.LADDER.indexOf(name));
      let d = 0;
      for (let k = 0; k < 40; k++) { const m = Object.assign(E.start(0, E.seeded(k + 1), []), { far: st.far, wind: { mph: 0, a: 0 } }); m.rng = E.dice(k); E.shoot(m, E.rivalShot(m, { ...st, s: 1.3 }, m.rng)); E.run(m); d += Math.hypot(m.x, m.y) / 40; }
      return d;
    };
    expect(tee('BISON DeSHAMPOO')).toBeGreaterThan(tee('JACK NICKELBACK') + 25);
    expect(tee('JOHN DAILY')).toBeGreaterThan(tee('JACK NICKELBACK') + 15);
    const irons = (name: string) => {
      const st = E.rival(E.LADDER.indexOf(name));
      let d = 0;
      for (let k = 0; k < 60; k++) { const m = E.start(4, E.seeded(k + 1), []); m.rng = E.dice(k); E.shoot(m, E.rivalShot(m, { ...st, s: 0.8 }, m.rng)); E.run(m); d += E.toPin(m) / 60; }
      return d;
    };
    expect(irons('SCOOTER SHUFFLER')).toBeLessThan(irons('RICKETY FOWLER') - 1);
  });

  it('the duck birdies every hole, off a 350 yard drive', () => {
    const far = E.STYLE[E.LADDER[E.DUCK]].far, drives: number[] = [];
    for (let id = 0; id < E.HOLES.length; id++) for (const n of [id, E.NASTY + id * 10 + (id % 4)]) {
      const m = Object.assign(E.start(n, E.seeded(id + 5), []), { duck: true, far });
      const seedAt = (k: number) => id * 77 + k * 7919;
      // the plan he makes ahead of time has to come out the same when the shots are really hit
      for (const q of E.drain(E.duckHole(m, E.rival(E.DUCK), seedAt))) {
        expect(q.s).toBe(m.strokes);
        m.rng = E.dice(seedAt(m.strokes), q.n);
        E.shoot(m, { ...q.o, ball: null });
        E.run(m);
        if (q.s === 0 && m.H.par > 3) drives.push(Math.hypot(m.x, m.y));
      }
      expect([m.H.name, m.state, m.strokes - m.H.par]).toEqual([m.H.name, 'done', -1]);
    }
    drives.sort((a, b) => a - b);
    expect(drives[drives.length >> 1]).toBeGreaterThan(325);
    expect(drives[drives.length >> 1]).toBeLessThan(375);
  });

  /* ---------- the Neon Open ---------- */
  const NEON9 = E.NEONS.map((i: number) => 100 + i * 10);
  it('the Neon Open is nine night holes, and every one has something moving on it', () => {
    expect(NEON9).toHaveLength(9);
    for (const n of NEON9) {
      const H = E.hole(n), mv = H.rocks.filter((q: { mv?: unknown }) => q.mv);
      expect(H.neon).toBe(1);
      if (H.name !== 'THE STRIP') expect(mv.length, H.name).toBeGreaterThan(0);
      for (const wx of ['rain', 'fog', 'night']) expect(E.canWx(n, wx)).toBe(false);
      for (const q of H.rocks) for (let t = 0; t < 12; t += 0.7) {
        const p = E.where(q, t);
        expect(E.SHAPES[p.m], p.m).toBeTruthy();
        expect(Number.isFinite(p.x + p.h)).toBe(true);
        expect(p.h).toBeGreaterThan(-(p.b || 0));
        expect(p.y).toBe(q.y);
      }
    }
    const R = E.round(E.NEON, 4, [], 1);
    expect(R.holes.map((n: number) => n - (n % 10))).toEqual(NEON9);
    expect(R.wx.every((w: unknown) => w === null)).toBe(true);
  });

  it('a shot tried in advance meets the moving landmarks exactly where the real one does', () => {
    for (const n of NEON9) for (let k = 0; k < 6; k++) {
      const m = E.start(n, E.seeded(k + 1)), o = E.suggest(m);
      m.rng = E.dice(k * 31 + n); m.mt = k * 1.37;
      const z = E.outcome(m, { ...o, acc: 0.05, over: 1 });
      E.shoot(m, { ...o, acc: 0.05, over: 1 }); E.run(m);
      expect([m.x, m.y, m.strokes]).toEqual([z.x, z.y, z.strokes]);
    }
  });

  it('clear and whenClear agree with a real flush shot', () => {
    let waits = 0, bonks = 0;
    for (const n of NEON9) for (let k = 0; k < 8; k++) {
      const m = E.start(n, E.seeded(k + 1), []), o = { ...E.suggest(m), acc: 0, over: 1 };
      m.wind.mph = 0;
      const l = E.crossings(m, o), hit = (t: number) => { const c = { ...m, safe: { ...m.safe }, spin: { x: 0, y: 0 }, ctl: { x: 0, y: 0 }, hit: {}, ev: [] as { k: string }[], mt: t, rng: () => 0.5 }; E.shoot(c, o); E.run(c); return c.ev.some((e: { k: string }) => e.k === 'rock'); };
      const t = E.whenClear(m, o, k * 0.9);
      expect(t - k * 0.9, E.hole(n).name).toBeLessThan(12);
      if (t > k * 0.9 + 0.2) waits++;
      expect(E.clear(l, t)).toBe(true);
      bonks += +hit(t);
    }
    expect(waits).toBeGreaterThan(3);
    expect(bonks).toBeLessThan(4);
  });

  it('the server knows the same neon pars, in the same order', () => {
    const R = E.round(E.NEON, 9, []), par = R.holes.map((n: number) => E.hole(n).par);
    expect(toPar(8, R.holes, par)).toBe(0);
    expect(toPar(8, [...R.holes].reverse(), [...par].reverse())).toBeNull();
    expect(toPar(9, R.holes, par)).toBeNull();
  });

  /* ---------- the duck, three other ways ---------- */
  it('the rematch modes change the weather, the clubs and nothing else', () => {
    for (const k of ['rain', 'night']) {
      const R = E.matchRound(E.DUCK, 11, k);
      expect(R.mode).toBe(k);
      expect(R.holes.length).toBe(9);
      R.holes.forEach((n: number, i: number) => expect(R.wx[i]).toBe(E.canWx(n, k) ? k : null));
    }
    expect(E.matchRound(3, 11, 'rain').mode).toBeUndefined();
    expect(E.matchRound(E.DUCK, 11).holes).toEqual(E.matchRound(E.DUCK, 11, 'nonsense').holes);
    for (const k in E.MODES) { expect(E.FEATS[E.MODES[k].feat]).toBeTruthy(); expect(Object.values(E.WARDROBE).some(q => (q as { feat?: string }).feat === E.MODES[k].feat)).toBe(true); }
  });

  it('with one club you can finish any hole using the five iron and the putter', () => {
    const R = E.matchRound(E.DUCK, 5, 'club');
    expect(R.holes.every((n: number) => n < 100)).toBe(true);
    for (const n of [...E.HOLES.keys()]) {
      const m = E.TWIST(E.start(n, E.seeded(n + 3)), 'club');
      m.rng = E.dice(n);
      for (let k = 0; m.state !== 'done' && k < 40; k++) {
        const o = E.suggest(m);
        expect([2, E.PUTTER]).toContain(o.club);
        expect(E.canUse(m, o.club)).toBe(true);
        E.shoot(m, { ...o, acc: 0, over: 1 }); E.run(m);
      }
      expect(m.state, E.hole(n).name).toBe('done');
    }
  });

  /* ---------- the ghost ---------- */
  it('a ghost survives the trip through a scorecard and stays close to the real ball', () => {
    const R = E.weekRound(1), holes = [], scores: number[] = [], real: { s: number; p: number[][] }[][] = [];
    for (let i = 0; i < 9; i++) {
      const m = E.start(R.holes[i], E.seeded(i + 2)), h = [], full = [];
      m.rng = E.dice(i);
      for (let k = 0; m.state !== 'done' && k < 12; k++) {
        const was = m.strokes, p: number[][] = []; let t = 0;
        E.shoot(m, { ...E.suggest(m), acc: 0.1, over: 1 });
        while (m.state === 'fly' || m.state === 'roll') { E.step(m, 1 / 120); t += 1 / 120; p.push([t, m.x, m.y, Math.max(0, m.z)]); }
        h.push(E.ghostShot(was, p)); full.push({ s: was, p });
      }
      holes.push(h); real.push(full); scores.push(m.strokes);
    }
    const g = E.ghostPack(holes);
    expect(g.length).toBeLessThan(E.GHOST);
    const back = E.ghostRead(g, scores);
    expect(back).toHaveLength(9);
    real.forEach((h, i) => h.forEach((q, j) => { expect(back[i][j].s).toBe(q.s); for (const p of q.p.filter((_, k) => k % 40 === 0)) { const a = E.ghostAt(back[i][j], p[0]); expect(Math.hypot(a.x - p[1], a.y - p[2], a.z - p[3])).toBeLessThan(1.6); } }));
    expect(ghostOf(g, scores)).toBe(g);
    expect(cardGhost(packCard(R.holes, scores, g))).toBe(g);
    expect(unpackCard(packCard(R.holes, scores, g))).toEqual({ h: R.holes, s: scores });
    for (const bad of ['', null, 5, '<b>', g + '!0', g.replace('!', ';'), 'zzzzzz,'.repeat(9), '0,0,0,0,0!'.repeat(9), g.replace(/^0/, '9')]) expect(E.ghostRead(bad, scores), String(bad).slice(0, 20)).toBeNull();
    expect(ghostOf('<script>', scores)).toBe('');
    expect(ghostOf('a'.repeat(7000), scores)).toBe('');
  });

  /* ---------- save codes ---------- */
  it('a save code keeps what the game wrote and drops what it could not have', () => {
    const w = E.wallet({ v: 2, tokens: 50, holes: 80, beat: 4, own: ['party'], wear: { hat: 'party' } });
    const good = { wallet: w, name: 'ACE', id: 'AB23', look: 2, days: { 3: -1 }, stamps: [0, 110 + 60, NEON9[0]], story: [0, 1], best9: -4, records: { 9: [{ n: 'ACE', r: -4 }] }, stats: { holes: 80 }, boss: { h: [1], s: [3], say: '1 UP', rel: -1, at: '2026-12-29' } };
    const c = E.cleanSave(JSON.parse(JSON.stringify(good)));
    expect(c).toMatchObject({ name: 'ACE', id: 'AB23', look: 2, best9: -4, days: { 3: -1 }, stamps: [0, 170, NEON9[0]], story: [0, 1] });
    expect(c.wallet).toEqual(w);
    expect(E.cleanSave(c)).toEqual(c);
    const evil = E.cleanSave({ wallet: { tokens: 'x', own: ['nope'] }, name: '<img src=x>', id: '<b>', look: 99, best9: '<i>', boss: { h: [1], s: [3], say: '<img>' }, records: { 9: [{ n: '<b>hi', r: 0 }] }, round: { v: 1 }, match: {}, story: ['<b>'], evil: 1 });
    expect(JSON.stringify(evil)).not.toMatch(/[<>]/);
    for (const k of ['evil', 'round', 'match', 'boss', 'look', 'best9', 'id']) expect(evil).not.toHaveProperty(k);
    for (const no of [null, 5, 'x', [], {}, { wallet: 3 }]) expect(E.cleanSave(no)).toBeNull();
    expect(E.tally('abc')).not.toBe(E.tally('abd'));
  });

  it("every head has a story scene, and nobody says what is in the pond before the last one falls", () => {
    const page = readFileSync(join(process.cwd(), "public/arcade/retro-open/index.html"), "utf8");
    const src = /const STORY=(\[[\s\S]*?\n\]);/.exec(page);
    expect(src).toBeTruthy();
    const story = new Function(`return ${src![1]}`)() as [string, string, ...[string, string][]][];
    expect(story.length).toBe(E.LADDER.length);
    story.forEach((scene, i) => {
      const lines = scene.slice(2) as [string, string][];
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.length).toBeLessThanOrEqual(4);
      for (const [who, text] of lines) {
        expect("SYN").toContain(who);
        expect(text.length).toBeLessThan(110);
      }
      if (i < E.DUCK) expect(JSON.stringify(scene)).not.toMatch(/duck|quack|waddle/i);
    });
  });

  it("two things in the locker never share a key, or one of them silently disappears", () => {
    const page = readFileSync(join(process.cwd(), "public/arcade/retro-open/index.html"), "utf8");
    const from = page.indexOf("WARDROBE={");
    const body = page.slice(from, page.indexOf("\n}", from));
    const keys = [...body.matchAll(/([A-Za-z0-9_]+):\{kind:/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(60);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  /* ---------- the duck, twice as serious, and the rest of this batch ---------- */
  const duckRound = (seed: number, hard: number) => {
    const R = { ...E.matchRound(E.DUCK, seed), hard };
    return R.holes.reduce((sum: number, n: number, i: number) => {
      const wx = R.wx?.[i] ?? null, m = Object.assign(E.start(n, E.seeded(R.seed + i * 101), [], wx), { duck: true, far: E.rival(E.DUCK).far, goal: E.duckGoal(R, i) });
      const at = (k: number) => R.seed + i * 131 + k * 7919;
      for (const q of E.drain(E.duckHole(m, E.rival(E.DUCK), at))) { m.rng = E.dice(at(q.s), q.n); E.shoot(m, { ...q.o, ball: null }); E.run(m); }
      return sum + m.strokes - m.H.par;
    }, 0);
  };
  it('the duck shoots about 11 under the first time and 12 or 13 under once you have beaten him', () => {
    for (let k = 0; k < 4; k++) {
      expect(Math.abs(duckRound(k * 97 + 5, 0) + 11)).toBeLessThanOrEqual(1);
      const n = duckRound(k * 97 + 5, 1);
      expect(n).toBeLessThanOrEqual(-11);
      expect(n).toBeGreaterThanOrEqual(-13);
    }
    const R = { ...E.matchRound(E.DUCK, 8), hard: 1 }, eagles = R.holes.map((n: number, i: number) => E.hole(n).par - E.duckGoal(R, i));
    expect(eagles.filter((v: number) => v === 2).length).toBe(3);
  });
  it('the trick shot of the day is the same for everyone, playable, and different every day', () => {
    const kinds: string[] = [];
    for (let day = 1; day <= 33; day++) {
      const q = E.trickDay(day), m = E.trickStart(q);
      expect(E.trickDay(day)).toEqual(q);
      kinds.push(q.k);
      expect([E.SURF[m.lie].name]).not.toContain('WATER');
      expect(m.strokes).toBe(0);
      expect(E.canUse(m, E.suggest(m).club)).toBe(true);
      expect(E.toPin(m)).toBeGreaterThan(12);
      if (q.only != null) expect(E.suggest(m).club).toBe(q.only);
    }
    expect(new Set(kinds.slice(0, 11)).size).toBe(11);
    const m = E.trickStart(E.trickDay(3)), pin = E.pinOf(m.H);
    expect(E.trickInches(m, { strokes: 1, done: 1, near: 0, x: pin[0], y: pin[1] })).toBe(0);
    expect(E.trickInches(m, { strokes: 2, done: 0, near: null, x: 0, y: 0 })).toBe(E.FAR5);
    expect(E.trickInches(m, { strokes: 1, done: 0, near: null, x: pin[0] + 1, y: pin[1] })).toBe(36);
    expect(E.trickBest([90, 40, 40])).toEqual({ d: 40, b: 2 });
    expect([0, 7, 40, 720, 6700, 9999].map(E.inchSay)).toEqual(['IN THE CUP', '7 IN', '3 FT 4 IN', '60 FT', '186 YD', 'NO MEASURE']);
  });
  it('the duck only bets with people who have beaten him, away from shared boards and the last hole', () => {
    const w = E.wallet({ tokens: 9, beat: E.LADDER.length }), R = (seed: number, more = {}) => ({ ...E.round(9, seed, [], 1), seed, ...more });
    const on = Array.from({ length: 200 }, (_, k) => E.betHole(R(k), w));
    expect(on.some((i) => i >= 0)).toBe(true);
    expect(on.some((i) => i < 0)).toBe(true);
    expect(on.every((i) => i === -1 || (i >= 1 && i < 8))).toBe(true);
    const k = on.findIndex((i) => i >= 0);
    expect(E.betHole(R(k), { ...w, beat: E.DUCK })).toBe(-1);
    expect(E.betHole(R(k), { ...w, tokens: 1 })).toBe(-1);
    expect(E.betHole(R(k, { week: 3 }), w)).toBe(-1);
    expect([E.betWon(3, 3), E.betWon(4, 3), E.betWon(5, 3)]).toEqual([1, 0, -1]);
    const b = E.drain(E.betShots(E.start(0, E.seeded(4), []), (s: number) => 40 + s));
    expect(b.s).toBeLessThan(E.hole(0).par);
    expect(b.q.length).toBeGreaterThan(0);
  });
  it('works out a handicap and a favorite club, and carries the new things to another phone', () => {
    expect(E.handicap({ holes: 17, pars: 17 })).toBeNull();
    expect(E.handicap({ holes: 18, pars: 18 })).toBe(0);
    expect(E.handicap({ holes: 18, bogeys: 18 })).toBe(18);
    expect([E.capSay(null), E.capSay(-2.5), E.capSay(7)]).toEqual(['--', '+2.5', '7.0']);
    expect(E.favorite([1, 0, 4, 0, 0, 0, 0, 99])).toBe(2);
    expect(E.favorite(null)).toBeNull();
    const base = { wallet: { v: 2, tokens: 1 } };
    expect(E.cleanSave({ ...base, hush: 1, pats: 12, clubs: [1, 2, 3, 4, 5, 6, 7, 8], trick: { day: 4, d: [10, 20], up: 'AMY' } })).toMatchObject({ hush: 1, pats: 12, clubs: [1, 2, 3, 4, 5, 6, 7, 8], trick: { day: 4, d: [10, 20], up: 'AMY' } });
    expect(E.cleanSave({ ...base, trick: { day: 4, d: [1, 2, 3, 4, 5, 6] } }).trick).toBeUndefined();
  });

  it('land hides whatever stands in the sea behind it, so ships never park on the green', () => {
    const src = html.match(/function sunkCol\([\s\S]*?\n\}/)![0];
    const drawn = (far: number[], d: number) => {
      const rows: number[] = [];
      const X = { drawImage: (...a: number[]) => { for (let i = 0; i < a[8]; i++) rows.push(a[6] + i); } };
      // one column, ten rows of screen, the ground starting at row 4
      new Function('X', 'VW', 'VH', 'HZ', 'far', src + ';return sunkCol')(X, 1, 10, 4, far)({ height: 8 }, 0, 0, 2, 8, d);
      return rows;
    };
    // sky, then open water, then the green 20 yards away
    expect(drawn([1e9, 1e9, 20, 15, 10, 5], 100)).toEqual([2, 3, 4, 5]);
    // nearer than the land: all of it shows
    expect(drawn([1e9, 1e9, 20, 15, 10, 9], 8)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    // both things that can stand in the sea go through it
    expect(html.match(/sunkCol\(s,/g)!.length).toBeGreaterThanOrEqual(3);
  });
});
