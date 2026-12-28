import type { ReactNode } from 'react';
import Link from 'next/link';
import './cards.css';

/** Page frame shared by the card games: back link, title, the game, one line of help. */
export default function CardTable({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="px-3 pb-12 bg-background overflow-x-clip">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between px-1 -mt-2 mb-1">
          <Link
            href="/play/card-games"
            className="inline-flex items-center gap-2 min-h-[44px] text-on-surface/70 hover:text-primary font-label text-base transition-colors"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
            Card Games
          </Link>
          <h1 className="font-headline italic text-2xl text-primary">{title}</h1>
        </div>
        <div className="cg min-h-[70vh]">{children}</div>
        <p className="text-on-surface-variant text-base text-center mt-6 px-2">{note}</p>
      </div>
    </section>
  );
}
