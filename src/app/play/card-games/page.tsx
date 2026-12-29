import type { Metadata } from 'next';
import Link from 'next/link';
import FadeIn from '@/components/FadeIn';
import { cardGames } from '@/lib/arcadeGames';
import { GameIcon } from '@/components/icons/ArcadeIcons';

const description = 'Free cribbage and solitaire in your browser, with no ads. Pick one and play as many hands as you like.';

export const metadata: Metadata = {
  title: 'Card Games',
  alternates: { canonical: '/play/card-games' },
  description,
  openGraph: {
    title: 'Card Games',
    description,
    images: [{ url: '/og/card-games.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/card-games.png'] },
};

/** The one Card Games box on /play opens here: pick a table. */
export default function CardGamesPage() {
  return (
    <section className="py-16 px-8 bg-background min-h-[60vh]">
      <div className="max-w-screen-2xl mx-auto">
        <FadeIn>
          <Link
            href="/play"
            className="inline-flex items-center gap-2 min-h-[44px] text-on-surface/70 hover:text-primary font-label text-base transition-colors"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
            Arcade
          </Link>
          <h1 className="font-headline italic text-5xl md:text-7xl text-primary mt-4 mb-4">Card Games</h1>
          <p className="text-on-surface-variant text-lg max-w-2xl mb-10">Which one are we playing?</p>
        </FadeIn>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {cardGames.map((game, i) => (
            <FadeIn key={game.slug} delay={i * 0.05} className="h-full">
              <Link
                href={`/play/${game.slug}`}
                className="group flex flex-col h-full bg-surface-container-highest rounded-[1.5rem] border border-white/[0.08] shadow-soft hover:border-primary/25 hover:shadow-premium transition-all p-8 md:p-10"
              >
                <GameIcon slug={game.slug} className="w-20 h-20 mb-6" />
                <h2 className="font-headline italic text-3xl md:text-4xl text-primary mb-4 group-hover:text-primary-fixed transition-colors">
                  {game.title}
                </h2>
                <p className="text-on-surface-variant leading-relaxed flex-1">{game.blurb}</p>
                <span className="mt-8 inline-flex items-center gap-1.5 text-primary font-label text-base font-semibold">
                  Deal me in
                  <span className="material-symbols-outlined text-base" aria-hidden="true">
                    arrow_forward
                  </span>
                </span>
              </Link>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
}
