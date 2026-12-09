import { type Fragment, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { ErrorOccurrences } from '../../application/usecases/error-occurrences.js';
import { type ErrorOccurrence, errorOccurrenceOf, type IdenticalOccurrences } from '../../domain/error-occurrence.js';

/**
 * The value of a key of a JSON object as `errorOccurrenceOf` reads it (`String(value)`), or NULL when the key is
 * missing or null: text comes unquoted, numbers and booleans as written. Anything but an object has no keys.
 */
const textOf = (json: Fragment, key: string): Fragment =>
  sql`multiIf(JSONType(${json}, ${raw(`'${key}'`)}) = 'Null', NULL, JSONType(${json}, ${raw(`'${key}'`)}) = 'String', JSONExtractString(${json}, ${raw(`'${key}'`)}), JSONExtractRaw(${json}, ${raw(`'${key}'`)}))`;

/** The attributes of the first `exception` event of the span ('' when it has none). */
const exceptionAttributes = raw(
  "JSONExtractRaw(arrayFirst(event -> JSONExtractString(event, 'name') = 'exception', JSONExtractArrayRaw(events)), 'attributes')",
);

/** An `exception.*` attribute of the span itself, or else of its exception event. */
const exceptionText = (key: string) => sql`coalesce(${textOf(raw('attributes'), key)}, ${textOf(exceptionAttributes, key)})`;

/** The service, type and message of an error span, read in ClickHouse the way `errorOccurrenceOf` reads them. */
const SERVICE = raw("if(service_name = '', 'unknown', service_name)");
const TYPE = sql`coalesce(${exceptionText('exception.type')}, 'Error')`;
const MESSAGE = sql`coalesce(${exceptionText('exception.message')}, nullIf(status_message, ''), nullIf(name, ''), 'Unknown error')`;

/** Reads error occurrences from the spans that ended with the ERROR status. */
export class ClickHouseErrorOccurrences implements ErrorOccurrences {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async of(projectId: string, since: Date): Promise<ErrorOccurrence[]> {
    const rows = await this.telemetry.rows<{ service_name: string; name: string; status_message: string; start_time: string; attributes: string; events: string }>(sql`
      SELECT service_name, name, status_message, start_time, attributes, events
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND status_code = 'ERROR' AND start_time > ${param.time(since)}`);
    return rows.map((row) =>
      errorOccurrenceOf({
        serviceName: row.service_name,
        name: row.name,
        statusMessage: row.status_message,
        startTime: momentOf(row.start_time),
        attributes: jsonOf(row.attributes, {}),
        events: jsonOf(row.events, []),
      }),
    );
  }

  async identicalOf(projectId: string): Promise<IdenticalOccurrences[]> {
    const rows = await this.telemetry.rows<{ serviceName: string; type: string; message: string; count: number; firstSeenAt: string; lastSeenAt: string }>(sql`
      SELECT ${SERVICE} AS serviceName, ${TYPE} AS type, ${MESSAGE} AS message,
        count() AS count, min(start_time) AS firstSeenAt, max(start_time) AS lastSeenAt
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND status_code = 'ERROR'
      GROUP BY serviceName, type, message`);
    return rows.map((row) => ({ ...row, firstSeenAt: momentOf(row.firstSeenAt), lastSeenAt: momentOf(row.lastSeenAt) }));
  }
}
