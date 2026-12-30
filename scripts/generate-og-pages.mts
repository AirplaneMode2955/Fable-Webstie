// Draws the 1200x630 share image for each article, case study and main page into public/og/.
// Run the site first, then:  node scripts/generate-og-pages.mts http://localhost:3000 [slug ...]
// New article or case study: run it with that slug. A test fails until the image exists. (Games: generate-og.mjs.)
import { createRequire } from 'node:module';
import { getOnSiteArticles } from '../src/lib/articles.ts';
import { caseStudies } from '../src/lib/caseStudies.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [base = 'http://localhost:3000', ...only] = process.argv.slice(2);

type Card = { slug: string; eyebrow: string; title: string; stat?: [string, string] };
const cards: Card[] = [
  ...getOnSiteArticles().map((a) => ({ slug: a.slug, eyebrow: `ARTICLE  ·  ${a.readTime.toUpperCase()}`, title: a.title })),
  ...caseStudies.map((c) => ({
    slug: c.slug,
    eyebrow: 'CASE STUDY',
    title: c.title,
    stat: [c.metrics[0].change, c.metrics[0].label] as [string, string],
  })),
  { slug: 'page-about', eyebrow: 'ABOUT', title: 'Marketer, husband, golfer, and still figuring it out.' },
  { slug: 'page-resume', eyebrow: 'RESUME', title: 'Marketing, SEO and AI systems, with the numbers behind them.' },
  { slug: 'page-projects', eyebrow: 'PROJECTS', title: "Things I've built, for work and for fun." },
  { slug: 'page-case-studies', eyebrow: 'CASE STUDIES', title: 'What the problem was, what I did, and what it moved.' },
  { slug: 'page-content', eyebrow: 'WRITING & PODCAST', title: 'SEO, AI search and careers, in plain English.' },
  { slug: 'page-contact', eyebrow: 'CONTACT', title: "Side projects, consulting, or a quick 9. Let's talk." },
  { slug: 'page-podcast', eyebrow: 'THE PODCAST', title: "Commute 2 Work, recorded from the driver's seat." },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await page.goto(`${base}/contact`, { waitUntil: 'load' });
for (const card of cards) {
  if (only.length && !only.includes(card.slug)) continue;
  await page.evaluate(async ({ eyebrow, title, stat }: Card) => {
    document.getElementById('og')?.remove();
    const el = document.createElement('div');
    el.id = 'og';
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;justify-content:space-between;padding:76px 90px 70px;background:#1a211a';
    const add = (parent: HTMLElement, text: string, css: string, cls = '') => {
      const p = document.createElement('p');
      p.textContent = text;
      p.style.cssText = css;
      p.className = cls;
      parent.append(p);
    };
    const size = title.length > 70 ? 62 : title.length > 45 ? 72 : 84;
    add(el, eyebrow, 'letter-spacing:.2em;font-size:24px;color:#a1a69d;white-space:pre');
    add(el, title, `font-size:${stat ? Math.min(size, 66) : size}px;line-height:1.1;color:#c9dbc3;text-wrap:balance`, 'font-headline italic');
    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;align-items:flex-end;justify-content:space-between;gap:40px';
    const left = document.createElement('div');
    if (stat) {
      add(left, stat[0], 'font-size:76px;line-height:1;color:#dbead6', 'font-headline italic');
      add(left, stat[1], 'font-size:24px;color:#c8ccc3;margin-top:10px');
    } else add(left, 'Jett Iverson', 'font-size:34px;color:#c8ccc3', 'font-headline italic');
    foot.append(left);
    add(foot, 'jettiverson.com', 'letter-spacing:.08em;font-size:24px;color:#a1a69d');
    el.append(foot);
    document.body.append(el);
    await document.fonts.ready;
  }, card);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `public/og/${card.slug}.png` });
  console.log(`public/og/${card.slug}.png`);
}
await browser.close();
