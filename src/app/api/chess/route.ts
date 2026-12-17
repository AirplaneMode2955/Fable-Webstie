import { NextRequest, NextResponse } from 'next/server';
import { cacheSeconds, isAllowedPath } from '@/lib/chessStats/relay';

/**
 * Fallback relay for the /chess dashboard. The page calls Chess.com's public
 * API straight from the browser; when that fails (some networks get a bot
 * check instead of JSON) it retries here. Only my own player endpoints are
 * allowed, so this can't be used as an open proxy.
 */

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('path');
  if (!isAllowedPath(path)) {
    return NextResponse.json({ error: 'not allowed' }, { status: 400 });
  }
  const res = await fetch(`https://api.chess.com/pub/${path}`, {
    headers: { 'User-Agent': 'jettiverson.com chess dashboard', Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    return NextResponse.json({ error: `Chess.com returned ${res.status}` }, { status: 502 });
  }
  const body = await res.text();
  const ttl = cacheSeconds(path);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, s-maxage=${ttl}, stale-while-revalidate=${ttl}`,
    },
  });
}
