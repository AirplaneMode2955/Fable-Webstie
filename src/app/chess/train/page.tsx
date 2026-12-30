import type { Metadata } from 'next';
import Trainer from './Trainer';

// Unlisted: not in the menu, the sitemap or search results.
export const metadata: Metadata = {
  title: 'Chess Trainer',
  description: 'A short daily chess session built from my own mistakes.',
  robots: { index: false, follow: false },
};

export default function TrainPage() {
  return (
    <section className="min-h-[80vh] bg-background px-4 pb-20 pt-4 md:px-8">
      <h1 className="sr-only">Chess Trainer</h1>
      <Trainer />
    </section>
  );
}
