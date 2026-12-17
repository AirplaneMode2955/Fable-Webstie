/**
 * Browser-side loader for the Chess.com public API (it sends CORS headers, so
 * no proxy route is needed). Finished months never change, so their slimmed
 * games are cached in localStorage; only the current month is refetched.
 */

import { CHESS_USERNAME, slimGames, type Game, type RawGame } from './parse';

const API = 'https://api.chess.com/pub/player';
const CACHE_KEY = 'chessdash:v2';
const CONCURRENCY = 4;

/** `complete` lists months that had already ended when they were fetched, so they can't change. */
type Cache = { months: Record<string, Game[]>; complete: string[] };

export type ChessStatsBlock = {
  last?: { rating: number; date: number };
  best?: { rating: number; date: number; game?: string };
  record?: { win: number; loss: number; draw: number };
};
export type PlayerStats = Partial<Record<'chess_rapid' | 'chess_blitz' | 'chess_bullet' | 'chess_daily', ChessStatsBlock>> & {
  tactics?: { highest?: { rating: number } };
  puzzle_rush?: { best?: { score: number } };
};

export type LoadResult = { games: Game[]; stats: PlayerStats | null };

function readCache(): Cache {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) {
      const c = JSON.parse(raw) as Cache;
      if (c && typeof c.months === 'object' && Array.isArray(c.complete)) return c;
    }
  } catch {
    /* corrupt or blocked storage: start clean */
  }
  return { months: {}, complete: [] };
}

function writeCache(c: Cache) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* quota or private mode: the dashboard still works, it just refetches next time */
  }
}

/** Once the direct call fails, every later request goes through the relay. */
let useRelay = false;

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Chess.com returned ${res.status}`);
  return res.json() as Promise<T>;
}

/**
 * Straight to Chess.com from the browser first. If that's blocked (a bot check
 * returns HTML with no CORS header, which surfaces as a network error), retry
 * through this site's /api/chess relay.
 */
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const relay = `/api/chess?path=${encodeURIComponent(url.replace('https://api.chess.com/pub/', ''))}`;
  if (useRelay) return fetchJson<T>(relay, signal);
  try {
    return await fetchJson<T>(url, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    useRelay = true;
    return fetchJson<T>(relay, signal);
  }
}

/** "…/games/2026/12" → "2026-12". */
const monthOf = (archiveUrl: string) => archiveUrl.split('/games/')[1]?.replace('/', '-') ?? archiveUrl;

export async function loadChessData(
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
  username = CHESS_USERNAME,
): Promise<LoadResult> {
  const user = username.toLowerCase();
  const [{ archives }, stats] = await Promise.all([
    getJson<{ archives: string[] }>(`${API}/${user}/games/archives`, signal),
    getJson<PlayerStats>(`${API}/${user}/stats`, signal).catch(() => null),
  ]);

  const cache = readCache();
  const now = new Date();
  const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const months: Record<string, Game[]> = {};
  const todo: string[] = [];
  for (const url of archives) {
    const m = monthOf(url);
    // Reuse a month only if it was already over when we cached it.
    if (cache.months[m] && cache.complete.includes(m)) months[m] = cache.months[m];
    else todo.push(url);
  }

  let done = archives.length - todo.length;
  onProgress(done, archives.length);

  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const url = todo[next++];
      const { games } = await getJson<{ games: RawGame[] }>(url, signal);
      months[monthOf(url)] = slimGames(games ?? [], username);
      onProgress(++done, archives.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));

  writeCache({ months, complete: Object.keys(months).filter((m) => m < thisMonth) });
  const games = Object.keys(months)
    .sort()
    .flatMap((m) => months[m]);
  return { games, stats };
}
