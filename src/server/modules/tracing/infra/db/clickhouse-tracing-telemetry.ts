import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { SpanLog } from '../../application/dto/tracing-dto.js';
import type { ServiceCalls } from '../../application/usecases/service-calls.js';
import type { SpanLogs } from '../../application/usecases/span-logs.js';
import type { ServiceCallTally } from '../../domain/service-dependency.js';
import type { ServiceMapPeriod } from '../../domain/service-map-period.js';

/** A parent span may start a little before the period its children start in. */
const PARENT_LEAD_MS = 60 * 60 * 1000;

export class ClickHouseTracingTelemetry implements ServiceCalls, SpanLogs {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async tallies(projectId: string, period: ServiceMapPeriod): Promise<ServiceCallTally[]> {
    const project = param.uuid(projectId);
    // Grouped by both services, a call within one service included: the domain decides what is a dependency.
    // Grace hash join: the parents are split in buckets, so a long period never holds them all in memory.
    return this.telemetry.rows<ServiceCallTally>(sql`
      SELECT
        parent.service_name AS callerService,
        child.service_name AS calleeService,
        count() AS callCount,
        countIf(child.status_code = 'ERROR') AS errorCount,
        sum(child.duration_ms) AS totalDurationMs
      FROM (
        SELECT trace_id, parent_span_id, service_name, status_code, duration_ms
        FROM spans
        WHERE project_id = ${project} AND start_time >= ${param.time(period.from)} AND start_time <= ${param.time(period.to)}
          AND parent_span_id != ''
      ) AS child
      INNER JOIN (
        SELECT trace_id, span_id, service_name
        FROM spans
        WHERE project_id = ${project}
          AND start_time >= ${param.time(new Date(period.from.getTime() - PARENT_LEAD_MS))} AND start_time <= ${param.time(period.to)}
      ) AS parent ON parent.trace_id = child.trace_id AND parent.span_id = child.parent_span_id
      GROUP BY callerService, calleeService
      SETTINGS join_algorithm = 'grace_hash', grace_hash_join_initial_buckets = 8`);
  }

  async of(projectId: string, traceId: string, spanId: string, limit: number): Promise<SpanLog[]> {
    const rows = await this.telemetry.rows<{
      id: string;
      service_name: string;
      timestamp: string;
      severity_number: number;
      severity_text: string;
      body: string;
      attributes: string;
    }>(sql`
      SELECT id, service_name, timestamp, severity_number, severity_text, body, attributes
      FROM logs
      WHERE project_id = ${param.uuid(projectId)} AND trace_id = ${param.string(traceId)} AND span_id = ${param.string(spanId)}
      ORDER BY timestamp
      LIMIT ${param.int(limit)}`);

    return rows.map((row) => ({
      id: row.id,
      traceId,
      spanId,
      serviceName: row.service_name,
      timestamp: momentOf(row.timestamp),
      severityNumber: row.severity_number,
      severityText: textOrNull(row.severity_text),
      body: row.body,
      attributes: jsonOf(row.attributes, {}),
    }));
  }
}
