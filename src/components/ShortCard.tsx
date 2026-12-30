import Image from 'next/image';
import { thumb, type Episode } from '@/lib/podcast';

/** A Short as a vertical card. `sizes` is wide because only the middle third of the image shows. */
export default function ShortCard({ short }: { short: Episode }) {
  return (
    <a
      href={`https://www.youtube.com/shorts/${short.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="group block"
    >
      <div className="relative aspect-[9/16] rounded-[1rem] overflow-hidden border border-white/[0.08] bg-surface-container-highest group-hover:border-primary/40 transition-colors">
        <Image
          src={thumb(short.id)}
          alt=""
          fill
          sizes="(max-width: 768px) 160vw, 80vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span
          className="material-symbols-outlined absolute bottom-3 right-3 text-white bg-black/50 rounded-full p-1.5"
          aria-hidden="true"
        >
          play_arrow
        </span>
      </div>
      <p className="mt-3 text-on-surface-variant text-base leading-snug group-hover:text-primary transition-colors">
        {short.title}
      </p>
    </a>
  );
}
