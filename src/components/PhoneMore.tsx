'use client';

import { Children, useRef, useState } from 'react';

/**
 * Shows the first few items on a phone and the rest behind a button. Tablets and
 * up always get everything, and every item stays in the HTML for search engines.
 */
export default function PhoneMore({
  children,
  show,
  label,
  className = '',
  buttonClassName = 'mt-8 w-full rounded-full border border-primary/40 px-6 py-4 font-label text-xs uppercase tracking-luxe text-primary',
}: {
  children: React.ReactNode;
  show: number;
  /** Button text, e.g. "Show 9 more". */
  label: string;
  className?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const firstHidden = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const reveal = () => {
    setOpen(true);
    // The button is about to vanish, so hand focus to the first item it uncovered.
    requestAnimationFrame(() => firstHidden.current?.focus({ preventScroll: true }));
  };
  return (
    <>
      <div className={className}>
        {items.map((item, i) => (
          <div
            key={i}
            ref={i === show ? firstHidden : undefined}
            tabIndex={i === show ? -1 : undefined}
            className={`outline-none ${!open && i >= show ? 'phone-more max-md:hidden' : ''}`}
          >
            {item}
          </div>
        ))}
      </div>
      {!open && items.length > show && (
        <button
          type="button"
          onClick={reveal}
          className={`md:hidden ${buttonClassName}`}
        >
          {label}
        </button>
      )}
    </>
  );
}
