/** Rules for the /api/chess relay: which Chess.com paths it may fetch and how long to cache them. */

const USER = 'eldricklover';
const ALLOWED = new RegExp(`^player/${USER}/(stats|games/archives|games/\\d{4}/\\d{2})$`);

export function isAllowedPath(path: string | null): path is string {
  return !!path && ALLOWED.test(path);
}

/** Finished months never change, so they can sit in the CDN for a day. */
export function cacheSeconds(path: string, now = new Date()): number {
  const m = path.match(/games\/(\d{4})\/(\d{2})$/);
  if (!m) return 600;
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const month = Number(m[1]) * 12 + Number(m[2]) - 1;
  return month < thisMonth ? 86400 : 600;
}
