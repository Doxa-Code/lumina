import type { SpanLog } from '../dto/tracing-dto.js';

/** The logs correlated with a span by its trace id and span id. */
export interface SpanLogs {
  /** Oldest first, at most `limit`. */
  of(projectId: string, traceId: string, spanId: string, limit: number): Promise<SpanLog[]>;
}
