import { UnexpectedError } from '../../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { FieldValue, LogCursor, LogFieldCount, LogView } from '../../application/dto/log-search-dto.js';
import type { LogReadError, LogSearch } from '../../application/usecases/log-search.js';
import type { HistogramBucket } from '../../domain/log-histogram.js';
import { InvalidLogQueryError, type LogField, type LogQuery } from '../../domain/log-query.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';
import { facetText, logConditions } from './clickhouse-log-query.js';

/** ClickHouse refuses a regular expression RE2 cannot compile with this error. */
const CANNOT_COMPILE_REGEXP = 'CANNOT_COMPILE_REGEXP';

const isInvalidRegex = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { type?: unknown }).type === CANNOT_COMPILE_REGEXP;

/** Runs a read that may hit a regular expression ClickHouse refuses: that is an invalid query, not a failure. */
async function guarded<T>(read: () => Promise<T>, query: LogQuery): Promise<Either<InvalidLogQueryError | UnexpectedError, T>> {
  try {
    return right(await read());
  } catch (error) {
    return left(isInvalidRegex(error) ? new InvalidLogQueryError('regex-invalid', query.text) : new UnexpectedError(error));
  }
}

interface LogRow {
  id: string;
  trace_id: string;
  span_id: string;
  service_name: string;
  timestamp: string;
  severity_number: number;
  severity_text: string;
  body: string;
  attributes: string;
  resource_attributes: string;
}

const viewOf = (row: LogRow): LogView => ({
  id: row.id,
  traceId: textOrNull(row.trace_id),
  spanId: textOrNull(row.span_id),
  serviceName: row.service_name,
  timestamp: momentOf(row.timestamp),
  severityNumber: row.severity_number,
  severityText: textOrNull(row.severity_text),
  body: row.body,
  attributes: jsonOf(row.attributes, {}),
  resourceAttributes: jsonOf(row.resource_attributes, {}),
});

export class ClickHouseLogSearch implements LogSearch {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  find(projectId: string, query: LogQuery, period: LogSearchPeriod, page: { limit: number; before?: LogCursor }): Promise<Either<LogReadError, LogView[]>> {
    const before = page.before ? sql` AND (timestamp, id) < (${param.time(page.before.timestamp)}, ${param.uuid(page.before.id)})` : sql``;
    return guarded(async () => {
      const rows = await this.telemetry.rows<LogRow>(sql`
        SELECT id, trace_id, span_id, service_name, timestamp, severity_number, severity_text, body, attributes, resource_attributes
        FROM logs
        WHERE ${logConditions(projectId, query, period)}${before}
        ORDER BY timestamp DESC, id DESC
        LIMIT ${param.int(page.limit)}`);
      return rows.map(viewOf);
    }, query);
  }

  histogram(projectId: string, query: LogQuery, period: LogSearchPeriod, bucketSeconds: number): Promise<Either<LogReadError, HistogramBucket[]>> {
    const seconds = param.int(bucketSeconds);
    return guarded(async () => {
      const rows = await this.telemetry.rows<{ start: string; total: number; errors: number; warnings: number }>(sql`
        SELECT
          toDateTime64(intDiv(toUnixTimestamp(timestamp), ${seconds}) * ${seconds}, 3, 'UTC') AS start,
          count() AS total,
          countIf(severity_number >= 17) AS errors,
          countIf(severity_number BETWEEN 13 AND 16) AS warnings
        FROM logs
        WHERE ${logConditions(projectId, query, period)}
        GROUP BY start
        ORDER BY start`);
      return rows.map((row) => ({ start: momentOf(row.start), total: row.total, errors: row.errors, warnings: row.warnings }));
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
      const rows = await this.telemetry.rows<{ value: string; count: number; sampled: number }>(sql`
        SELECT value, count() AS count, sum(count()) OVER () AS sampled
        FROM (
          SELECT ${facetText(field)} AS value
          FROM logs
          WHERE ${logConditions(projectId, query, period)}
          ORDER BY timestamp DESC
          LIMIT ${param.int(sample)}
        )
        GROUP BY value
        ORDER BY count DESC, value`);
      const values = rows.flatMap((row) => (row.value === '' ? [] : [{ value: row.value, count: row.count }])).slice(0, limit);
      return { sampled: rows[0]?.sampled ?? 0, values };
    }, query);
  }

  async fields(projectId: string, period: LogSearchPeriod, sample: number, limit: number): Promise<LogFieldCount[]> {
    return this.telemetry.rows<LogFieldCount>(sql`
      SELECT key, count() AS count
      FROM (
        SELECT mapKeys(attribute_values) AS keys
        FROM logs
        WHERE project_id = ${param.uuid(projectId)} AND timestamp BETWEEN ${param.time(period.from)} AND ${param.time(period.to)}
        ORDER BY timestamp DESC
        LIMIT ${param.int(sample)}
      )
      ARRAY JOIN keys AS key
      GROUP BY key
      ORDER BY count DESC, key
      LIMIT ${param.int(limit)}`);
  }
}
