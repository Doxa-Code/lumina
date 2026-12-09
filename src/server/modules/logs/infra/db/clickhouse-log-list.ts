import type { AttributeFilter } from '../../../../../shared/attribute-filter.js';
import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { allOf, containing, hasAllAttributes } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';

export interface LogListCriteria {
  from?: Date;
  to?: Date;
  serviceName?: string;
  severityNumber?: number;
  traceId?: string;
  search?: string;
  attributes: readonly AttributeFilter[];
  limit: number;
  offset: number;
}

interface LogRow {
  id: string;
  project_id: string;
  trace_id: string;
  span_id: string;
  service_name: string;
  service_namespace: string;
  timestamp: string;
  observed_timestamp: string;
  severity_number: number;
  severity_text: string;
  body: string;
  attributes: string;
  resource_attributes: string;
}

const COLUMNS = sql`id, project_id, trace_id, span_id, service_name, service_namespace, timestamp, observed_timestamp,
  severity_number, severity_text, body, attributes, resource_attributes`;

const entryOf = (row: LogRow) => ({
  id: row.id,
  projectId: row.project_id,
  traceId: textOrNull(row.trace_id),
  spanId: textOrNull(row.span_id),
  serviceName: row.service_name,
  serviceNamespace: textOrNull(row.service_namespace),
  timestamp: momentOf(row.timestamp).toISOString(),
  observedTimestamp: momentOf(row.observed_timestamp).toISOString(),
  severityNumber: Number(row.severity_number),
  severityText: textOrNull(row.severity_text),
  body: textOrNull(row.body),
  attributes: jsonOf(row.attributes, {}),
  resourceAttributes: jsonOf(row.resource_attributes, {}),
});

/** The plain log list of the app and the MCP tools (the log explorer searches with ClickHouseLogSearch). */
export class ClickHouseLogList {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async list(projectId: string, criteria: LogListCriteria) {
    const rows = await this.telemetry.rows<LogRow>(sql`
      SELECT ${COLUMNS} FROM logs
      WHERE ${allOf([
        sql`project_id = ${param.uuid(projectId)}`,
        criteria.from ? sql`timestamp >= ${param.time(criteria.from)}` : undefined,
        criteria.to ? sql`timestamp <= ${param.time(criteria.to)}` : undefined,
        criteria.serviceName ? sql`service_name LIKE ${param.string(containing(criteria.serviceName))}` : undefined,
        criteria.severityNumber ? sql`severity_number >= ${param.int(criteria.severityNumber)}` : undefined,
        criteria.traceId ? sql`trace_id = ${param.string(criteria.traceId)}` : undefined,
        criteria.search ? sql`body LIKE ${param.string(containing(criteria.search))}` : undefined,
        hasAllAttributes(criteria.attributes),
      ])}
      ORDER BY timestamp DESC
      LIMIT ${param.int(criteria.limit)} OFFSET ${param.int(criteria.offset)}`);
    return rows.map(entryOf);
  }

  async get(projectId: string, logId: string) {
    const [row] = await this.telemetry.rows<LogRow>(sql`
      SELECT ${COLUMNS} FROM logs WHERE project_id = ${param.uuid(projectId)} AND id = ${param.uuid(logId)} LIMIT 1`);
    return row ? entryOf(row) : null;
  }
}
