import type { Either } from '../../../../../shared/either.js';
import type { HistogramBucket } from '../../domain/log-histogram.js';
import type { InvalidLogQueryError, LogField, LogQuery } from '../../domain/log-query.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';
import type { FieldValue, LogCursor, LogFieldCount, LogView } from '../dto/log-search-dto.js';

/**
 * Reads the stored logs. The database runs the regular expressions of the query and may refuse one the
 * domain accepted (its dialect differs a little): that comes back as an invalid query.
 */
export interface LogSearch {
  find(projectId: string, query: LogQuery, period: LogSearchPeriod, page: { limit: number; before?: LogCursor }): Promise<Either<InvalidLogQueryError, LogView[]>>;
  histogram(projectId: string, query: LogQuery, period: LogSearchPeriod, bucketSeconds: number): Promise<Either<InvalidLogQueryError, HistogramBucket[]>>;
  /** The most frequent values of the field among the newest `sample` logs of the search. */
  fieldValues(
    projectId: string,
    query: LogQuery,
    period: LogSearchPeriod,
    field: LogField | 'severity',
    sample: number,
    limit: number,
  ): Promise<Either<InvalidLogQueryError, { sampled: number; values: FieldValue[] }>>;
  /** The attribute keys of the newest `sample` logs of the period, most frequent first. */
  fields(projectId: string, period: LogSearchPeriod, sample: number, limit: number): Promise<LogFieldCount[]>;
}
