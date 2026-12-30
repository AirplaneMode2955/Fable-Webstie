// Draws the 1200x630 share image for each game into public/og/, using the site's own fonts and icons.
// Run the site first, then:  node scripts/generate-og.mjs http://localhost:3000 [slug ...]
// New game: add it to `lines` with a short line for the card. Needs Playwright (see capture-project-screenshots.mjs).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [base = 'http://localhost:3000', ...only] = process.argv.slice(2);
// slug: [title, line, icon if it is not the slug, page the icon is on]
const lines = {
  play: ['Play', 'Six new daily puzzles every midnight, and a drawer full of games.', 'retro-open'],
  'play-me-chess': ['Play Me in Chess', 'A bot trained on 311 of my real games. Beat me if you can.'],
  'retro-open': ['Retro Open', 'Pixel golf. Three brutal new holes every day.'],
  'blunder-of-the-day': ['Blunder of the Day', 'A real position, right before I blew it. Do better.'],
  'brilliant-moves': ['Brilliant Moves', 'A daily puzzle from my best sacrifices. Find the move.'],
  'card-games': ['Card Games', 'Cribbage and solitaire, with no ads.'],
  cribbage: ['Cribbage', 'Play the computer. It counts, then grades every card.', 'cribbage', '/play/card-games'],
  solitaire: ['Solitaire', 'Klondike with no ads. Every deal can be won.', 'solitaire', '/play/card-games'],
  'roxie-run': ['Roxie Run', 'My dog stole the laundry. Stay ahead of Izzy.'],
  birthdle: ['Birthdle', "Guess a famous person's birthday in six tries."],
  'table-talk': ['Table Talk', 'Five football clubs, one hidden stat. Put them in order.'],
  'gut-check': ['Gut Check', 'Which headline won? Which line did a machine write?'],
  'mini-chess': ['Mini Chess', 'Chess on a 5×5 board, against a bot that bites.'],
  gauntlet: ['Gauntlet', 'Start with a king and a pawn. Earn the rest.'],
  'career-signature': ['Career Signature', 'What kind of work are you actually built for?'],
  'pixel-terrarium': ['Pixel Terrarium', 'A tiny pixel city that lives on its own.'],
  'read-the-green': ['Read the Green', 'Read the slope. Sink the putt.', 'read-the-green', '/play/archived'],
  'retro-world-cup': ['Retro Cup', 'Build a squad and run the season.', 'retro-world-cup', '/play/archived'],
  'fairway-chess': ['Fairway Chess', '5×5 chess with water hazards and bunkers.', 'fairway-chess', '/play/archived'],
  'chess-stats': ['Chess Stats', 'Every Chess.com game I have played, live.', 'play-me-chess'],
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
let at = '';
for (const [slug, [title, line, icon = slug, on = '/play']] of Object.entries(lines)) {
  if (only.length && !only.includes(slug)) continue;
  if (at !== on) await page.goto(base + (at = on), { waitUntil: 'load' });
  await page.evaluate(async ([title, line, icon, eyebrow]) => {
    document.getElementById('og')?.remove();
    const svg = document.querySelector(`main a[href="/play/${icon}"] svg`).cloneNode(true);
    svg.removeAttribute('class');
    svg.style.cssText = 'width:300px;height:300px;filter:none';
    const el = document.createElement('div');
    el.id = 'og';
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;gap:60px;padding:0 90px;background:#1a211a';
    el.innerHTML = `<div style="flex:1"><p style="letter-spacing:.2em;font-size:24px;color:#8d958b">${eyebrow}</p>
      <p class="font-headline italic" style="font-size:${title.length > 13 ? 82 : 108}px;line-height:1.05;color:#c9dbc3;margin:34px 0 28px"></p>
      <p style="font-size:32px;line-height:1.35;color:#c8ccc3"></p><p style="letter-spacing:.08em;font-size:24px;color:#8d958b;margin-top:52px">jettiverson.com</p></div>`;
    el.querySelectorAll('p')[1].textContent = title;
    el.querySelectorAll('p')[2].textContent = line;
    el.append(svg);
    document.body.append(el);
    await document.fonts.ready;
  }, [title, line, icon, slug === 'chess-stats' ? 'CHESS' : 'THE ARCADE']);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `public/og/${slug}.png` });
  console.log(`public/og/${slug}.png`);
}
await browser.close();
