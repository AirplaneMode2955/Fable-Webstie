import { getOnSiteArticles, type Article } from './articles';
import { getCaseStudyBySlug, type CaseStudy } from './caseStudies';

const SEARCH = ['SEO', 'GEO', 'GEO / AI Search', 'AI Search', 'Search Console', 'Analytics', 'Analytics & GA4'];

/** Articles that share the most topics, newest first on a tie. */
export function relatedArticles(topics: string[], skip = '', count = 2): Article[] {
  const score = (a: Article) => a.topics.filter((t) => topics.includes(t)).length;
  return getOnSiteArticles()
    .filter((a) => a.slug !== skip)
    .sort((a, b) => score(b) - score(a))
    .slice(0, count);
}

/** The case study that shows the article's subject in practice. */
export function relatedCaseStudy(topics: string[]): CaseStudy {
  return getCaseStudyBySlug(topics.some((t) => SEARCH.includes(t)) ? 'organic-search' : 'ai-prospecting-agent')!;
}
