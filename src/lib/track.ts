import { sendGAEvent } from '@next/third-parties/google';

/** The GA event for a clicked link, or null if it is not one worth counting. */
export function linkEvent(href: string): string | null {
  if (/\/resume\.pdf($|[?#])/.test(href)) return 'resume_download';
  if (href.startsWith('mailto:')) return 'email_click';
  if (/^https:\/\/(www\.)?linkedin\.com\//.test(href)) return 'linkedin_click';
  if (/^https:\/\/(www\.)?searchlightdigitalai\.com/.test(href)) return 'searchlight_click';
  return null;
}

/** Counts on the live site only, so previews and local work stay out of the numbers. */
export function track(event: string, more: Record<string, string | number> = {}) {
  if (!/(^|\.)jettiverson\.com$/.test(window.location.hostname)) return;
  sendGAEvent('event', event, { page: window.location.pathname, ...more });
}
