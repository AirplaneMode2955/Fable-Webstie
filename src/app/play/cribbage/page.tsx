import type { Metadata } from 'next';
import CardTable from '@/components/cards/CardTable';
import Cribbage from '@/components/cards/Cribbage';

export const metadata: Metadata = {
  title: 'Cribbage',
  alternates: { canonical: '/play/cribbage' },
  description:
    'Free cribbage against the computer with no ads. Three levels, automatic scoring, and a grade on every throw and every card you peg.',
  openGraph: {
    title: 'Cribbage',
    description:
      'Free cribbage against the computer with no ads. Three levels, automatic scoring, and a grade on every throw and every card you peg.',
    images: [{ url: '/og/cribbage.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/og/cribbage.png'] },
};

export default function CribbagePage() {
  return (
    <CardTable
      title="Cribbage"
      note="First to 121. The game counts every hand for you. Your game and record are saved in this browser."
    >
      <Cribbage />
    </CardTable>
  );
}
