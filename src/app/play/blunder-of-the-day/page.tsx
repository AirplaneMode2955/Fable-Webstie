import type { Metadata } from 'next';
import Link from 'next/link';
import Blunder from './Blunder';

const description =
  'A daily chess puzzle built from my own mistakes. Real positions from my Chess.com games, right before I blew them. Find the move I missed.';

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
    <section className="min-h-[70vh] bg-background px-4 py-12 md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/play"
          className="mb-8 inline-flex items-center gap-2 font-label text-xs uppercase tracking-luxe text-on-surface/60 transition-colors hover:text-primary"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Arcade
        </Link>
        <h1 className="font-headline text-5xl italic leading-tight text-primary">Blunder of the Day</h1>
        <p className="mb-8 mt-2 max-w-xl text-on-surface-variant">
          Real positions from my Chess.com games, right before I blew them. Find the move I missed.
        </p>
        <Blunder />
      </div>
    </section>
  );
}
