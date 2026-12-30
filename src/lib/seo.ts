import type { Metadata } from 'next';
import type { Article } from './articles';
import type { CaseStudy } from './caseStudies';

export const SITE = 'https://jettiverson.com';
const PERSON = { '@type': 'Person', '@id': `${SITE}/#jett`, name: 'Jett Iverson', url: SITE };

/** Title, description, canonical and share card for one page. `image` is a file in public/og, without .png. */
export function pageMeta({
  title,
  description,
  path,
  image = 'default',
  type = 'website',
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: 'website' | 'article';
}): Metadata {
  const url = `/og/${image}.png`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: 'Jett Iverson', type, images: [{ url, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [url] },
  };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "October 2026" becomes "2026-10". Articles only record a month, so no day is made up. */
export function isoMonth(date: string): string | undefined {
  const [month, year] = date.split(' ');
  const i = MONTHS.indexOf(month);
  return i < 0 || !/^\d{4}$/.test(year ?? '') ? undefined : `${year}-${String(i + 1).padStart(2, '0')}`;
}

const crumbs = (section: [string, string], title: string, path: string) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], section, [title, path]].map(([name, p], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: SITE + p,
  })),
});

export function articleJsonLd(a: Article) {
  const path = `/content/${a.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: a.title,
        description: a.excerpt,
        datePublished: isoMonth(a.date),
        author: PERSON,
        publisher: PERSON,
        image: `${SITE}/og/${a.slug}.png`,
        mainEntityOfPage: SITE + path,
        keywords: a.topics.join(', '),
      },
      crumbs(['Content', '/content'], a.title, path),
    ],
  };
}

export function caseStudyJsonLd(c: CaseStudy) {
  const path = `/case-studies/${c.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: c.title,
        description: c.tagline,
        author: PERSON,
        publisher: PERSON,
        image: `${SITE}/og/${c.slug}.png`,
        mainEntityOfPage: SITE + path,
        keywords: c.tags.join(', '),
      },
      crumbs(['Case Studies', '/case-studies'], c.title, path),
    ],
  };
}
