/* Download my monthly game archives, politely. Chess.com blocks fast crawls and asks for
   gzip, If-None-Match and a low rate, so: one request at a time, a long pause between
   them, ETags remembered, and a full stop at the first refusal. Safe to re-run; it picks
   up where it left off.
   Usage: node scripts/blunders/fetch.mjs [delaySeconds] [months]
   `months` fetches only the newest few, for the monthly run, which starts with an empty cache. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DELAY = Math.max(20, Number(process.argv[2]) || 45) * 1000;
const MONTHS = Number(process.argv[3]) || Infinity;
const DIR = path.join(import.meta.dirname, '.cache/games');
const META = path.join(DIR, '_etags.json');
const API = 'https://api.chess.com/pub/player/eldricklover/games';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await mkdir(DIR, { recursive: true });
const etags = JSON.parse(await readFile(META, 'utf8').catch(() => '{}'));

async function get(url, etag) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'personal-blunder-builder/1.0', 'Accept-Encoding': 'gzip', ...(etag && { 'If-None-Match': etag }) },
  });
  if (res.status === 304) return null;
  if (!res.ok || !res.headers.get('content-type')?.includes('json')) {
    console.error(`Refused (${res.status}): ${(await res.text()).slice(0, 200)}\nStopping. Try again much later.`);
    process.exit(1);
  }
  return res;
}

const { archives } = await (await get(`${API}/archives`)).json();
const now = new Date().toISOString().slice(0, 7);
for (const url of archives.reverse().slice(0, MONTHS)) {
  const month = url.split('/games/')[1].replace('/', '-');
  // A month that was already over when we saved it can't change.
  if (etags[month]?.closed) continue;
  await sleep(DELAY);
  const res = await get(url, etags[month]?.etag);
  if (res) await writeFile(path.join(DIR, `${month}.json`), await res.text());
  etags[month] = { etag: res?.headers.get('etag') ?? etags[month]?.etag, closed: month < now };
  await writeFile(META, JSON.stringify(etags));
  console.log(`${month} ${res ? 'saved' : 'unchanged'}`);
}
console.log('up to date');
