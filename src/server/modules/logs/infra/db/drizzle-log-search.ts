import { and, desc, eq, sql } from 'drizzle-orm';
import { logs } from '../../../../../infrastructure/database/schema/telemetry.js';
import { UnexpectedError } from '../../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { FieldValue, LogCursor, LogFieldCount, LogView } from '../../application/dto/log-search-dto.js';
import type { LogReadError, LogSearch } from '../../application/usecases/log-search.js';
import type { HistogramBucket } from '../../domain/log-histogram.js';
import { InvalidLogQueryError, type LogField, type LogQuery } from '../../domain/log-query.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';
import { facetText, logConditions, severityNumberOf } from './log-query-sql.js';

/** Postgres refuses a regular expression it cannot compile with this SQLSTATE. */
const INVALID_REGULAR_EXPRESSION = '2201B';

const isInvalidRegex = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === INVALID_REGULAR_EXPRESSION;

/** Runs a read that may hit a regular expression Postgres refuses: that is an invalid query, not a failure. */
async function guarded<T>(read: () => Promise<T>, query: LogQuery): Promise<Either<InvalidLogQueryError | UnexpectedError, T>> {
  try {
    return right(await read());
  } catch (error) {
    return left(isInvalidRegex(error) ? new InvalidLogQueryError('regex-invalid', query.text) : new UnexpectedError(error));
  }
}

export class DrizzleLogSearch implements LogSearch {
  constructor(private readonly db: Database) {}

  find(projectId: string, query: LogQuery, period: LogSearchPeriod, page: { limit: number; before?: LogCursor }): Promise<Either<LogReadError, LogView[]>> {
    const before = page.before ? sql`(${logs.timestamp}, ${logs.id}) < (${page.before.timestamp.toISOString()}::timestamptz, ${page.before.id}::uuid)` : undefined;
    return guarded(async () => {
      const rows = await this.db
        .select()
        .from(logs)
        .where(and(logConditions(projectId, query, period), before))
        .orderBy(desc(logs.timestamp), desc(logs.id))
        .limit(page.limit);
      return rows.map((row) => ({
        id: row.id,
        traceId: row.traceId,
        spanId: row.spanId,
        serviceName: row.serviceName,
        timestamp: row.timestamp,
        severityNumber: Number.parseInt(row.severityNumber, 10),
        severityText: row.severityText,
        body: row.body,
        attributes: row.attributes,
        resourceAttributes: row.resourceAttributes,
      }));
    }, query);
  }

  histogram(projectId: string, query: LogQuery, period: LogSearchPeriod, bucketSeconds: number): Promise<Either<LogReadError, HistogramBucket[]>> {
    const bucket = sql<string>`to_timestamp(floor(extract(epoch from ${logs.timestamp}) / ${bucketSeconds}) * ${bucketSeconds})`;
    return guarded(async () => {
      // GROUP BY by position: the bucket carries parameters, and Postgres never matches two copies of them.
      const rows = await this.db
        .select({
          start: bucket,
          total: sql<string>`count(*)`,
          errors: sql<string>`count(*) filter (where ${severityNumberOf} >= 17)`,
          warnings: sql<string>`count(*) filter (where ${severityNumberOf} between 13 and 16)`,
        })
        .from(logs)
        .where(logConditions(projectId, query, period))
        .groupBy(sql`1`)
        .orderBy(sql`1`);
      return rows.map((row) => ({ start: new Date(row.start), total: Number(row.total), errors: Number(row.errors), warnings: Number(row.warnings) }));
    }, query);
  }

  fieldValues(
    projectId: string,
    query: LogQuery,
    period: LogSearchPeriod,
    field: LogField | 'severity',
    sample: number,
    limit: number,
  ): Promise<Either<LogReadError, { sampled: number; values: FieldValue[] }>> {
    return guarded(async () => {
      const newest = this.db
        .select({ value: sql<string | null>`${facetText(field)}`.as('value') })
        .from(logs)
        .where(logConditions(projectId, query, period))
        .orderBy(desc(logs.timestamp))
        .limit(sample)
        .as('newest');
      const rows = await this.db
        .select({ value: newest.value, count: sql<string>`count(*)`, sampled: sql<string>`sum(count(*)) over ()` })
        .from(newest)
        .groupBy(newest.value)
        .orderBy(sql`2 desc`, newest.value);
      const values = rows.flatMap((row) => (row.value === null ? [] : [{ value: row.value, count: Number(row.count) }])).slice(0, limit);
      return { sampled: rows.length > 0 ? Number(rows[0].sampled) : 0, values };
    }, query);
  }

  async fields(projectId: string, period: LogSearchPeriod, sample: number, limit: number): Promise<LogFieldCount[]> {
    const newest = this.db
      .select({ attributes: logs.attributes, resourceAttributes: logs.resourceAttributes })
      .from(logs)
      .where(and(eq(logs.projectId, projectId), sql`${logs.timestamp} between ${period.from.toISOString()}::timestamptz and ${period.to.toISOString()}::timestamptz`))
      .orderBy(desc(logs.timestamp))
      .limit(sample)
      .as('newest');
    const key = sql<string>`jsonb_object_keys(${newest.attributes} || ${newest.resourceAttributes})`;
    const keys = this.db.select({ key: key.as('key') }).from(newest).as('keys');
    const rows = await this.db
      .select({ key: keys.key, count: sql<string>`count(*)` })
      .from(keys)
      .groupBy(keys.key)
      .orderBy(sql`2 desc`, keys.key)
      .limit(limit);
    return rows.map((row) => ({ key: row.key, count: Number(row.count) }));
  }
}
