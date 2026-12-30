import type { Metadata } from 'next';
import Link from 'next/link';
import Brilliant from './Brilliant';

const description =
  'A daily chess puzzle from the best sacrifices in my own Chess.com games. Find the move I played, work out why it wins, then finish it off.';

export const metadata: Metadata = {
  title: 'Brilliant Moves',
  alternates: { canonical: '/play/brilliant-moves' },
  description,
  openGraph: {
    title: 'Brilliant Moves: find the sacrifice',
    description,
    images: [{ url: '/og/brilliant-moves.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/brilliant-moves.png'] },
};

export default function BrilliantPage() {
  return (
    <section className="min-h-[70vh] bg-background px-4 pb-16 pt-4 md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h1 className="font-headline text-2xl italic text-primary md:text-3xl">Brilliant Moves</h1>
          <Link
            href="/play"
            className="inline-flex shrink-0 items-center gap-2 font-label text-xs uppercase tracking-luxe text-on-surface/70 transition-colors hover:text-primary"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Arcade
          </Link>
        </div>
        <Brilliant />
      </div>
    </section>
  );
}
