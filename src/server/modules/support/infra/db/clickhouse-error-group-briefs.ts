import { and, eq } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { type Fragment, join, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { containing, EXCEPTION_EVENT_ATTRIBUTES, jsonText } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { ErrorGroupBriefs, ErrorGroupRecord } from '../../application/usecases/error-group-briefs.js';
import type { ErrorSpanRecord } from '../../domain/error-occurrence-detail.js';

/** How far before its last occurrence the latest span of an error group is looked for. */
const LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
/** The start of a title: the rest of a message usually changes from one occurrence to the next. */
const TITLE_PREFIX_LENGTH = 60;
const MIN_PREFIX_LENGTH = 10;

/** The title up to its first number (ids, counts), when that leaves enough text to tell errors apart. */
export function stablePrefixOf(title: string): string {
  const start = title.slice(0, TITLE_PREFIX_LENGTH);
  const beforeNumber = start.split(/\d/)[0] ?? '';
  return beforeNumber.length >= MIN_PREFIX_LENGTH ? beforeNumber : start;
}

/** The message of an error span: its exception message, else that of its exception event, its status or its name. */
const MESSAGE = sql`coalesce(${jsonText(raw('attributes'), 'exception.message')}, ${jsonText(EXCEPTION_EVENT_ATTRIBUTES, 'exception.message')}, nullIf(status_message, ''), name)`;

/** Reads the error group in Postgres and its latest error span in ClickHouse. */
export class ClickHouseErrorGroupBriefs implements ErrorGroupBriefs {
  constructor(
    private readonly telemetry: TelemetryDatabase,
    private readonly database: Database,
  ) {}

  async find(projectId: string, errorGroupId: string): Promise<ErrorGroupRecord | null> {
    const [row] = await this.database
      .select()
      .from(errorGroups)
      .where(and(eq(errorGroups.projectId, projectId), eq(errorGroups.id, errorGroupId)))
      .limit(1);
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      status: row.status,
      services: Array.isArray(row.services) ? row.services.map(String) : [],
      occurrences: Number(row.eventCount) || 0,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
    };
  }

  async latestErrorSpan(projectId: string, errorGroup: ErrorGroupRecord): Promise<ErrorSpanRecord | null> {
    const scope = join(
      [
        sql`project_id = ${param.uuid(projectId)}`,
        sql`status_code = 'ERROR'`,
        ...(errorGroup.services.length > 0 ? [sql`service_name IN ${param.strings(errorGroup.services)}`] : []),
        sql`start_time >= ${param.time(new Date(errorGroup.lastSeenAt.getTime() - LOOKBACK_MS))}`,
        sql`start_time <= ${param.time(new Date(errorGroup.lastSeenAt.getTime() + 60_000))}`,
      ],
      ' AND ',
    );
    const latest = async (condition: Fragment) => {
      const [row] = await this.telemetry.rows<SpanRow>(sql`
        SELECT trace_id, span_id, service_name, service_version, name, status_message, start_time, attributes, resource_attributes, events
        FROM spans
        WHERE ${scope} AND ${condition}
        ORDER BY start_time DESC
        LIMIT 1`);
      return row ? errorSpanOf(row) : null;
    };

    const exact = await latest(sql`${MESSAGE} = ${param.string(errorGroup.title)}`);
    if (exact) return exact;
    // The title is the first message of the group: later ones may differ in ids and numbers at the end.
    return latest(sql`${MESSAGE} ILIKE ${param.string(containing(stablePrefixOf(errorGroup.title)).slice(1))}`);
  }
}

interface SpanRow {
  trace_id: string;
  span_id: string;
  service_name: string;
  service_version: string;
  name: string;
  status_message: string;
  start_time: string;
  attributes: string;
  resource_attributes: string;
  events: string;
}

const errorSpanOf = (row: SpanRow): ErrorSpanRecord => ({
  traceId: row.trace_id,
  spanId: row.span_id,
  serviceName: row.service_name,
  serviceVersion: textOrNull(row.service_version),
  name: row.name,
  statusMessage: textOrNull(row.status_message),
  startTime: momentOf(row.start_time),
  attributes: jsonOf(row.attributes, {}),
  resourceAttributes: jsonOf(row.resource_attributes, {}),
  events: jsonOf(row.events, []),
});
