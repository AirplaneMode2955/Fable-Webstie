import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { articles, getOnSiteArticles } from './articles';
import { caseStudies } from './caseStudies';
import { relatedArticles, relatedCaseStudy } from './related';
import { articleJsonLd, isoMonth } from './seo';
import { linkEvent } from './track';

it('every article, case study and main page has its own share image', () => {
  const slugs = [
    ...getOnSiteArticles().map((a) => a.slug),
    ...caseStudies.map((c) => c.slug),
    ...['about', 'resume', 'projects', 'case-studies', 'content', 'contact', 'podcast'].map((p) => `page-${p}`),
  ];
  for (const s of slugs) expect(existsSync(`public/og/${s}.png`), `${s}: run scripts/generate-og-pages.mts`).toBe(true);
});

it('article dates become a real month, never an invented day', () => {
  expect(isoMonth('October 2026')).toBe('2026-10');
  expect(isoMonth('soon')).toBeUndefined();
  for (const a of articles) expect(isoMonth(a.date), a.slug).toMatch(/^\d{4}-\d{2}$/);
  expect(JSON.stringify(articleJsonLd(articles[0]))).toContain('"datePublished":"2026-10"');
});

it('related links never point back at the same article or off the site', () => {
  for (const a of getOnSiteArticles()) {
    const r = relatedArticles(a.topics, a.slug);
    expect(r).toHaveLength(2);
    expect(r.every((x) => x.slug !== a.slug && x.source === 'on-site')).toBe(true);
    expect(relatedCaseStudy(a.topics)).toBeTruthy();
  }
});

describe('case study charts', () => {
  it('the search chart matches the headline number', () => {
    const c = caseStudies.find((s) => s.slug === 'organic-search')!.chart!;
    if (c.kind !== 'columns') throw new Error('wrong chart');
    expect((c.points.at(-1)!.value / c.points[0].value).toFixed(1)).toBe('27.2');
  });
  it('the YouTube split adds up to the totals and the 26%', () => {
    const c = caseStudies.find((s) => s.slug === 'youtube-growth')!.chart!;
    if (c.kind !== 'split') throw new Error('wrong chart');
    const [a, b] = c.rows.map((r) => r.values);
    expect([a[0] + a[1], b[0] + b[1]]).toEqual([31944, 419736]);
    expect(Math.round((b[0] / a[0] - 1) * 100)).toBe(26);
    expect(Math.round((b[1] / (b[0] + b[1])) * 100)).toBe(92);
  });
});

it('counts the links that matter and ignores the rest', () => {
  expect(linkEvent('/resume.pdf')).toBe('resume_download');
  expect(linkEvent('mailto:a@b.com')).toBe('email_click');
  expect(linkEvent('https://www.linkedin.com/in/jettiverson')).toBe('linkedin_click');
  expect(linkEvent('https://www.searchlightdigitalai.com/')).toBe('searchlight_click');
  expect(linkEvent('/resume')).toBeNull();
  expect(linkEvent('https://notlinkedin.com/')).toBeNull();
});
