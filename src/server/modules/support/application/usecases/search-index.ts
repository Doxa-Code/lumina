import type { SearchHit } from '../dto/search-dto.js';

/** Where the global search looks. Every method answers at most `limit` hits of one type. */
export interface SearchIndex {
  traceById(projectId: string, traceId: string): Promise<SearchHit | null>;
  traceBySpanId(projectId: string, spanId: string): Promise<SearchHit | null>;
  endUsers(projectId: string, text: string, limit: number): Promise<SearchHit[]>;
  errorGroups(projectId: string, text: string, limit: number): Promise<SearchHit[]>;
  services(projectId: string, text: string, limit: number): Promise<SearchHit[]>;
  requests(projectId: string, text: string, limit: number): Promise<SearchHit[]>;
  logs(projectId: string, text: string, limit: number): Promise<SearchHit[]>;
}
