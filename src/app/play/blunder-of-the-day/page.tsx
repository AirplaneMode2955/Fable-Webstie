import type { Metadata } from 'next';
import Link from 'next/link';
import Blunder from './Blunder';

const description =
  'A daily chess puzzle built from my own mistakes. Real positions from my Chess.com games, right before I blew them. Find the move I missed, then play out the rest of the line.';

export const metadata: Metadata = {
  title: 'Blunder of the Day',
  alternates: { canonical: '/play/blunder-of-the-day' },
  description,
  openGraph: {
    title: 'Blunder of the Day: play it better than Jett',
    description,
    images: [{ url: '/og/default.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/default.png'] },
};

export default function BlunderPage() {
  return (
    <section className="min-h-[70vh] bg-background px-4 pb-16 pt-4 md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h1 className="font-headline text-2xl italic text-primary md:text-3xl">Blunder of the Day</h1>
          <Link
            href="/play"
            className="inline-flex shrink-0 items-center gap-2 font-label text-xs uppercase tracking-luxe text-on-surface/60 transition-colors hover:text-primary"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Arcade
          </Link>
        </div>
        <Blunder />
      </div>
    </section>
  );
}
