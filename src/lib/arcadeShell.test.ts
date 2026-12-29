import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { arcadeGames, featuredGames, hostedGames } from './arcadeGames';

const page = (slug: string) => readFileSync(`public/arcade/${slug}/index.html`, 'utf8');

describe('every hosted game', () => {
  for (const { slug } of hostedGames) {
    it(slug, () => {
      const html = page(slug);
      expect(html).toMatch(/^<!DOCTYPE html>/i);
      expect(html).toContain('name="viewport"');
      expect(html).toContain('<script defer src="../shell.js"></script>');
      expect(html).toMatch(/<a [^>]*data-arcade-back href="\/play" hidden/);
      expect(html).toContain(`https://jettiverson.com/og/${slug}.png`);
      if (slug !== 'pixel-terrarium') expect(html).toContain("arcadeTrack?.('finish'"); // the terrarium never ends
    });
  }
});

it('every game on the site has its own share image', () => {
  for (const g of arcadeGames) if (g.mode !== 'link') expect(existsSync(`public/og/${g.slug}.png`), g.slug).toBe(true);
});

it('gut check does not lead the shelf', () => {
  expect(featuredGames.slice(0, 4).map((g) => g.slug)).toEqual(['play-me-chess', 'retro-open', 'blunder-of-the-day', 'card-games']);
});

describe('birthdle', () => {
  const src = page('birthdle');
  const script = src.slice(src.indexOf('const DATA = ['), src.indexOf('function puzzleNumber()'));
  const { DATA, COUNTRIES, CONTINENTS, dailyIndex } = new Function(`${script}; return { DATA, COUNTRIES, CONTINENTS, dailyIndex };`)() as {
    DATA: { n: string; m: number; d: number; y: number; co: string }[];
    COUNTRIES: string[];
    CONTINENTS: Record<string, string>;
    dailyIndex: (y: number, m: number, d: number) => number;
  };

  it('people are unique, with real dates and guessable countries', () => {
    expect(new Set(DATA.map((p) => p.n)).size).toBe(DATA.length);
    for (const p of DATA) {
      const d = new Date(Date.UTC(p.y, p.m - 1, p.d));
      expect([d.getUTCMonth() + 1, d.getUTCDate()], p.n).toEqual([p.m, p.d]);
      expect(COUNTRIES, p.n).toContain(p.co);
      expect(CONTINENTS[p.co], p.n).toBeTruthy();
    }
  });
  it('nobody comes back until everyone has had a day', () => {
    const run = Array.from({ length: DATA.length }, (_, i) => {
      const d = new Date(Date.UTC(2027, 0, 1 + i));
      return dailyIndex(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    });
    expect(new Set(run).size).toBe(DATA.length);
  });
  it('days before 2027 keep the person they had', () => {
    for (const d of [29, 30, 31]) expect(dailyIndex(2026, 12, d)).toBeLessThan(58);
  });
});
