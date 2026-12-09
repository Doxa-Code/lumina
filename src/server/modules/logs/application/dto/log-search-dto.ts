import type { LogDropRuleKind } from '../../../../../shared/log-drop-rules.js';
import type { HistogramBucket } from '../../domain/log-histogram.js';

/** Where the next page of a log search starts: the last log shown (newest first, ties broken by id). */
export interface LogCursor {
  timestamp: Date;
  id: string;
}

export interface LogSearchInput {
  projectId: string;
  /** The search bar text (see LogQuery). Empty lists every log of the period. */
  query: string;
  /** Default: the hour before `to`, which defaults to now. */
  from?: Date;
  to?: Date;
}

export interface SearchLogsInput extends LogSearchInput {
  before?: LogCursor;
  limit: number;
}

export interface LogView {
  id: string;
  traceId: string | null;
  spanId: string | null;
  serviceName: string;
  timestamp: Date;
  severityNumber: number;
  severityText: string | null;
  body: string | null;
  attributes: Record<string, unknown>;
  resourceAttributes: Record<string, unknown>;
}

export interface SearchLogsOutput {
  from: Date;
  to: Date;
  logs: LogView[];
  /** The cursor of the next page, or null when the period has no older logs. */
  nextCursor: LogCursor | null;
}

export interface LogHistogramOutput {
  from: Date;
  to: Date;
  bucketSeconds: number;
  buckets: HistogramBucket[];
}

export interface FieldValuesInput extends LogSearchInput {
  field: string;
}

export interface FieldValue {
  value: string;
  count: number;
}

export interface FieldValuesOutput {
  field: string;
  /** How many logs were read to count the values (the newest of the search). */
  sampled: number;
  values: FieldValue[];
}

export interface LogFieldCount {
  key: string;
  count: number;
}

export interface LogDropRuleView {
  id: string;
  kind: LogDropRuleKind;
  value: string;
  createdAt: Date;
}
