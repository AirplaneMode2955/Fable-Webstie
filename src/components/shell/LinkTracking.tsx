'use client';

import { useEffect } from 'react';
import { linkEvent, track } from '@/lib/track';

/** One listener for the whole site: resume, email, LinkedIn and SearchLight clicks go to GA. */
export default function LinkTracking() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.type === 'auxclick' && e.button !== 1) return; // middle click opens a tab, right click does not
      const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      const event = link && linkEvent(link.getAttribute('href')!);
      if (event) track(event);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('auxclick', onClick, true);
    };
  }, []);
  return null;
}
