import type { Metadata } from 'next';
import CardTable from '@/components/cards/CardTable';
import Klondike from '@/components/cards/Klondike';

export const metadata: Metadata = {
  title: 'Solitaire',
  alternates: { canonical: '/play/solitaire' },
  description:
    'Free Klondike solitaire with no ads. Draw one or three, unlimited undo, hints, and deals that can always be won.',
  openGraph: {
    title: 'Solitaire',
    description:
      'Free Klondike solitaire with no ads. Draw one or three, unlimited undo, hints, and deals that can always be won.',
    images: [{ url: '/og/solitaire.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/solitaire.png'] },
};

export default function KlondikePage() {
  return (
    <CardTable
      title="Solitaire"
      note="Tap a card to send it to its best spot, or drag it. Your game and record are saved in this browser."
    >
      <Klondike />
    </CardTable>
  );
}
