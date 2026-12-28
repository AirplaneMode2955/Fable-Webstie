/**
 * Rebuilds the site's icon font with only the icons in src/lib/iconNames.json.
 * The full Material Symbols font is 4 MB; this subset is about 9 KB.
 *
 * To use a new icon: add its name to src/lib/iconNames.json, then `npm run icons`.
 */
import { readFile, writeFile } from 'node:fs/promises';

const names = JSON.parse(await readFile(new URL('../src/lib/iconNames.json', import.meta.url), 'utf8'));
const out = new URL('../src/app/fonts/material-symbols-subset.woff2', import.meta.url);

const url =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,350,0,0' +
  `&icon_names=${[...names].sort().join(',')}&display=block`;
// Google only serves woff2 to browsers it recognizes.
const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36' };

const css = await fetch(url, { headers });
if (!css.ok) throw new Error(`Google Fonts said ${css.status}. Is every name in iconNames.json a real icon?`);
const src = (await css.text()).match(/url\((https:[^)]+)\) format\('woff2'\)/)?.[1];
if (!src) throw new Error('No woff2 file in the Google Fonts response.');
const font = await fetch(src);
if (!font.ok) throw new Error(`Font download failed: ${font.status}`);
const bytes = Buffer.from(await font.arrayBuffer());
await writeFile(out, bytes);
console.log(`${names.length} icons, ${(bytes.length / 1024).toFixed(1)} KB`);
