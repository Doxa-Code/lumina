import type { RouterOutputs } from './trpc';
import { browserSessionPath, endUserPath, tracePath } from './app-paths';

export type SearchHit = RouterOutputs['support']['search']['hits'][number];

const withSearch = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(params).toString()}`;

/** Where a global search result opens. */
export function searchHitLink(hit: Pick<SearchHit, 'type' | 'id' | 'title'> & { traceId?: string | null }): string {
  switch (hit.type) {
    case 'trace':
    case 'request':
      return tracePath(hit.id);
    case 'end-user':
      return endUserPath(hit.id);
    case 'browser-session':
      return browserSessionPath(hit.id);
    case 'service':
      return withSearch('/traces', { serviceName: hit.id });
    case 'error-group':
      return withSearch('/errors', { search: hit.title });
    case 'log':
      return hit.traceId ? tracePath(hit.traceId) : withSearch('/logs', { search: hit.title });
    default:
      return unknownHit(hit.type);
  }
}

/** Every type is handled above: a new type of hit fails to compile here until it gets a link. */
const unknownHit = (type: never): string => `/?unknown-search-hit=${String(type)}`;
