import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The rules live inline in the hosted page. Pull them out and play them here.
const html = readFileSync(join(process.cwd(), 'public/arcade/retro-world-cup/index.html'), 'utf8');
const scope: Record<string, any> = {};
new Function('self', html.match(/<script id="engine">([\s\S]*?)<\/script>/)![1])(scope);
const E = scope.RetroCup;

const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const id = (code: string) => E.TEAMS.find((t: any) => t.code === code).id;

/** A sharp player: waits for a green lane, fakes the keeper, dives at the ball. */
function sharp(m: any) {
  const o = m.mo;
  if (m.state !== 'moment' || !o || o.t < 0) return;
  if (o.kind === 'pass' && o.t > 0.5) {
    const i = o.opts.findIndex((a: any) => E.lane(m, a) === 2);
    if (i >= 0) E.pickPass(m, i);
  }
  if (o.kind === 'shoot' && !o.shot) {
    if (o.type === 'header') {
      if (Math.abs(o.aim.u) > 30 && Math.abs(o.aim.u) < 42 && o.aim.v < 31 && o.aim.u * o.ku < 0) E.fire(m);
    } else {
      E.aim(m, o.t < 1.5 ? 36 : -34, 24);
      if (o.t > 1.9) E.fire(m);
    }
  }
  if (o.kind === 'save' && o.t > o.strike + 0.6) E.dive(m, o.tu, o.tv);
}

function play(a: number, b: number, opts: any, seed: number, act?: (m: any) => void) {
  const m = E.createMatch(a, b, opts, seeded(seed));
  const n = { moments: 0, passes: 0, seconds: 0 };
  while (m.state !== 'done' && n.seconds < 900) {
    for (const e of E.step(m, 1 / 30)) {
      if (e.e === 'moment') n.moments++;
      if (e.e === 'pass') n.passes++;
    }
    act?.(m);
    n.seconds += 1 / 30;
  }
  return { m, n };
}

describe('Retro Cup matches', () => {
  it('always finish, with plenty of passing and big moments', () => {
    for (let s = 0; s < 25; s++) {
      const { m, n } = play(id('USA'), id('JPN'), { level: 0 }, s, sharp);
      expect(m.state).toBe('done');
      expect(n.passes).toBeGreaterThan(25);
      expect(n.moments).toBeGreaterThanOrEqual(4);
      expect(n.seconds).toBeLessThan(220);
    }
  });

  it('reward playing well over doing nothing', () => {
    const diff = (act?: (m: any) => void) => {
      let d = 0;
      for (let s = 0; s < 25; s++) {
        const { m } = play(id('USA'), id('JPN'), { level: 0 }, s, act);
        d += m.score[0] - m.score[1];
      }
      return d / 25;
    };
    expect(diff(sharp)).toBeGreaterThan(1);
    expect(diff()).toBeLessThan(-1);
  });

  it('always offer three different teammates to pass to', () => {
    for (let i = 1; i < 7; i++) {
      const m = E.createMatch(id('USA'), id('JPN'), {}, seeded(i));
      m.carrier = m.ents[i];
      E.startPass(m);
      expect(new Set([m.carrier, ...m.mo.opts.map((o: any) => o.e)]).size).toBe(4);
    }
  });

  it('never end a knockout level, even if it goes to penalties', () => {
    for (let s = 0; s < 60; s++) {
      const r = play(id('BRA'), id('FRA'), { ko: true, level: 3 }, s, s % 2 ? sharp : undefined).m.result;
      if (r.me === r.opp) expect(r.pme).not.toBe(r.popp);
    }
    // force one, so the shootout itself is always covered
    const m = E.createMatch(id('BRA'), id('FRA'), { ko: true, level: 3 }, seeded(9));
    Object.assign(m, { period: 3, min: 120, due: [], state: 'play' });
    for (let i = 0; i < 9000 && m.state !== 'done'; i++) {
      E.step(m, 1 / 30);
      sharp(m);
    }
    expect(m.state).toBe('done');
    expect(m.result.pme).not.toBe(m.result.popp);
  });

  it('decide shootouts as soon as they are out of reach', () => {
    expect(E.pensOver({ me: [1, 1, 1], opp: [0, 0, 0] })).toBe(true);
    expect(E.pensOver({ me: [1, 1, 1], opp: [1, 0, 0] })).toBe(false);
    expect(E.pensOver({ me: [1, 1, 1, 1, 1], opp: [1, 1, 1, 1, 1] })).toBe(false);
    expect(E.pensOver({ me: [1, 1, 1, 1, 1, 1], opp: [1, 1, 1, 1, 1] })).toBe(false);
    expect(E.pensOver({ me: [1, 1, 1, 1, 1, 1], opp: [1, 1, 1, 1, 1, 0] })).toBe(true);
  });
});

describe('Retro Cup tournament', () => {
  const run = (seed: number, me: number, opp: number) => {
    const rng = seeded(seed);
    const c = E.createCup(id('USA'), rng);
    let games = 0;
    while (E.fixture(c)) {
      E.report(c, { me, opp }, rng);
      games++;
    }
    return { c, games };
  };

  it('is seven wins to the trophy', () => {
    const { c, games } = run(1, 2, 0);
    expect(games).toBe(7);
    expect(E.finish(c)).toBe('World champions');
    expect(c.games).toHaveLength(48);
    expect(c.ko.map((r: any) => r.length)).toEqual([8, 4, 2, 1]);
  });

  it('still crowns a winner when you go out early', () => {
    for (let s = 0; s < 20; s++) {
      const { c, games } = run(s, 0, 4);
      expect(games).toBe(3);
      expect(E.finish(c)).toBe('Out in the groups');
      expect(c.champ).not.toBeNull();
    }
  });

  it('draws 32 different countries into groups of four', () => {
    const { groups } = E.createCup(0, seeded(3));
    expect(new Set(groups.flat()).size).toBe(32);
    expect(groups.every((g: number[]) => g.length === 4)).toBe(true);
  });
});

describe('Retro Cup squads', () => {
  it('give every country 14 distinct players and a legal best seven', () => {
    for (const t of E.TEAMS) {
      const sq = E.squad(t.id);
      expect(new Set(sq.map((p: any) => p.name)).size, t.code).toBe(14);
      expect(sq.every((p: any) => !p.trait || E.TRAITS[p.trait])).toBe(true);
      expect(E.autoPick(sq).map((i: number) => sq[i].pos)).toEqual(E.SLOT);
    }
  });

  it('leave out suspended players', () => {
    const sq = E.squad(id('USA'));
    const best = E.autoPick(sq);
    sq[best[6]].ban = 1;
    expect(E.autoPick(sq)).not.toContain(best[6]);
  });

  it('make tired players and players out of position worse', () => {
    const p = E.squad(id('USA'))[11];
    expect(E.rate({ ...p, fit: 50 }, 6)).toBeLessThan(E.rate(p, 6) - 10);
    expect(E.stat(p, 'sho', 4)).toBeLessThan(E.stat(p, 'sho', 6));
  });

  it('let the player you pick change the moment', () => {
    const shot = (trait: string, type: string) => {
      const m = E.createMatch(id('USA'), id('JPN'), {}, seeded(4));
      Object.assign(m.ents[6], { trait });
      E.startShot(m, type, m.ents[6]);
      return m.mo;
    };
    expect(shot('Clinical', '1v1').r0).toBeLessThan(shot('', '1v1').r0);
    expect(shot('Speedster', '1v1').limit).toBeGreaterThan(shot('', '1v1').limit);
    expect(shot('Air King', 'header').slow).toBeLessThan(shot('', 'header').slow);
    expect(shot('Penalty King', 'pen').r0).toBeLessThan(shot('', 'pen').r0);
  });

  it('stop for the manager at halftime, allow three subs, and keep subbed players off', () => {
    const m = E.createMatch(id('USA'), id('JPN'), { manage: true }, seeded(2));
    for (let i = 0; i < 9000 && !m.wait; i++) E.step(m, 1 / 30);
    expect(m.period).toBe(1);
    for (let i = 0; i < 300; i++) E.step(m, 1 / 30);
    expect(m.period).toBe(1);
    const off = m.line[6];
    expect(E.sub(m, 6, 12)).toBe(true);
    expect(E.sub(m, 6, off)).toBe(false);
    const bench = m.squad.filter((p: any) => p.pos !== 'GK' && !m.line.includes(p.id) && !m.off.has(p.id));
    expect(E.sub(m, 1, bench[0].id)).toBe(true);
    expect(E.sub(m, 2, bench[1].id)).toBe(true);
    expect(E.sub(m, 3, bench[2].id)).toBe(false);
    expect(m.ents[6].name).toBe(m.squad[12].name);
    E.resume(m, 'push');
    E.step(m, 1 / 30);
    expect(m.period).toBe(2);
  });

  it('tire starters, rest the bench, and ban on a second yellow', () => {
    const c = E.createCup(id('USA'), seeded(5));
    const { m } = play(c.me, E.fixture(c).opp, { squad: c.squad }, 5);
    expect(c.squad.every((p: any) => p.fit === 100)).toBe(true); // a match never edits the saved squad
    m.booked = new Set([m.line[1]]);
    E.upkeep(c, m);
    const booked = c.squad[m.line[1]];
    expect(booked.yel).toBe(1);
    expect(c.squad[m.line[4]].fit).toBeLessThan(95);
    expect(c.squad.find((p: any) => !m.played.has(p.id)).fit).toBe(100);
    E.upkeep(c, m);
    expect(booked.ban).toBe(1);
    m.booked = new Set();
    E.upkeep(c, m);
    expect(booked.ban).toBe(0);
  });
});
