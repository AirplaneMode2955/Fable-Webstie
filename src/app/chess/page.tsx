import type { Metadata } from 'next';
import PageHero from '@/components/PageHero';
import ChessDashboard from './ChessDashboard';

export const metadata: Metadata = {
  title: 'Chess Stats',
  alternates: { canonical: '/chess' },
  description:
    "Every Chess.com game Jett Iverson has played, live: rating history, openings, how games end, when he plays best, and the rivals he can't shake.",
  openGraph: {
    title: 'Chess Stats — Jett Iverson',
    description: 'Rating history, openings, rivals and more, pulled live from Chess.com.',
    images: [{ url: '/og/chess-stats.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/chess-stats.png'] },
};

export default function ChessPage() {
  return (
    <>
      <PageHero eyebrow="Chess · Live data" title="Chess Stats" watermark="Chess">
        <p className="max-w-xl text-lg text-on-surface-variant">
          Every game I&apos;ve played on Chess.com, pulled live. Where my rating has been, which openings work for me,
          and the opponents I can&apos;t seem to beat.
        </p>
      </PageHero>
      <section className="px-6 md:px-8 py-12 bg-background">
        <div className="max-w-screen-xl mx-auto">
          <ChessDashboard />
        </div>
      </section>
    </>
  );
}
