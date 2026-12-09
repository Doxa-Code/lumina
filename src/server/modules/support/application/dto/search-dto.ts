import type { SearchTermKind } from '../../domain/search-term.js';

/** What a global search result points to; the client turns it into a link. */
export type SearchHitType = 'trace' | 'end-user' | 'browser-session' | 'error-group' | 'service' | 'request' | 'log';

export interface SearchHit {
  type: SearchHitType;
  /** Trace id, end user identifier, error group id, service name...: what the link needs. */
  id: string;
  title: string;
  detail: string | null;
  at: Date | null;
  /** The trace a log belongs to, when it has one. */
  traceId?: string | null;
}

export interface SearchResults {
  term: string;
  kind: SearchTermKind;
  hits: SearchHit[];
}
