'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GameIcon } from '@/components/icons/ArcadeIcons';
import { dailies, todayStatus } from '@/lib/dailies';

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Every daily game in one row, with a check on the ones already played today. */
export default function TodayShelf() {
  const [status, setStatus] = useState<{ done: string[]; streak: number }>({ done: [], streak: 0 });

  // Saves live in this browser, so the checks fill in after load, and again on the way back from a game.
  useEffect(() => {
    const update = () => setStatus(todayStatus(read));
    update();
    window.addEventListener('pageshow', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.removeEventListener('pageshow', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const { done, streak } = status;
  const all = done.length === dailies.length;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-6">
        <h2 className="font-headline italic text-4xl md:text-5xl text-primary">Today</h2>
        <p className="text-on-surface-variant text-sm" role="status">
          {all ? 'All done. New ones at midnight.' : done.length ? `${done.length} of ${dailies.length} done` : 'New every day at midnight'}
          {streak > 0 && ` · ${streak} ${streak === 1 ? 'day' : 'days'} in a row`}
        </p>
      </div>
      <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
        {dailies.map((g) => {
          const played = done.includes(g.slug);
          return (
            <li key={g.slug}>
              <Link
                href={`/play/${g.slug}`}
                className={`group flex h-full flex-col rounded-2xl border p-5 transition-colors ${
                  played
                    ? 'bg-surface-container-low border-primary/30'
                    : 'bg-surface-container-high border-white/[0.08] hover:border-primary/25'
                }`}
              >
                <span className="flex items-start justify-between mb-4">
                  <GameIcon slug={g.slug} className="w-10 h-10" />
                  {played && (
                    <span className="material-symbols-outlined text-primary text-2xl" aria-hidden="true">
                      check_circle
                    </span>
                  )}
                </span>
                <span className="font-headline italic text-xl leading-tight text-primary">{g.title}</span>
                <span className="mt-1 text-sm text-on-surface-variant">{played ? 'Done for today' : g.hook}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
