import { DocsGuidePage } from './docs-guide-page';
import { useDocsLocale } from './docs-locale';
import { queriesGuide } from './queries-guide';

/** The guide to every kind of query in Tracklime, with a table of contents. */
export function QueriesPage() {
  return <DocsGuidePage guide={queriesGuide(useDocsLocale())} />;
}
