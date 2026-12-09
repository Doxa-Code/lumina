import { type Fragment, join, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { attributeOrNull, hasAnyAttribute } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { EndUserActivity } from '../../application/dto/timeline-dto.js';
import type { Period, SubjectAttributes, SupportTelemetry } from '../../application/usecases/support-telemetry.js';
import type { TimelineLog, TimelineRequest } from '../../domain/timeline.js';
import { TimelineSubject } from '../../domain/timeline-subject.js';

/** The end user named by a span, by the same keys and order as TimelineSubject.endUserOf. */
export const END_USER_OF_SPAN: Fragment = sql`coalesce(${join(TimelineSubject.endUserAttributeKeys.map(attributeOrNull), ', ')})`;

/** Orders the spans of a trace with its root first, then by start: `argMin` by it reads the root span. */
export const ROOT_FIRST = raw("(parent_span_id != '', start_time)");

export class ClickHouseSupportTelemetry implements SupportTelemetry {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async requestsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineRequest[]> {
    const matching = await this.telemetry.rows<{ trace_id: string }>(sql`
      SELECT trace_id, min(start_time) AS started_at
      FROM spans
      WHERE project_id = ${param.uuid(projectId)}
        AND start_time >= ${param.time(period.from)} AND start_time <= ${param.time(period.to)}
        AND ${hasAnyAttribute(subject.attributeKeys, subject.identifier)}
      GROUP BY trace_id
      ORDER BY started_at DESC
      LIMIT ${param.int(limit)}`);
    if (matching.length === 0) return [];

    // The request is the whole trace: told by its root span, failed when any of its spans failed.
    const traces = await this.telemetry.rows<{
      trace_id: string;
      started_at: string;
      ended_at: string;
      failed: number;
      name: string;
      service_name: string;
      status_message: string;
    }>(sql`
      SELECT trace_id, min(start_time) AS started_at, max(end_time) AS ended_at, max(status_code = 'ERROR') AS failed,
        argMin(name, ${ROOT_FIRST}) AS name, argMin(service_name, ${ROOT_FIRST}) AS service_name,
        argMinIf(status_message, start_time, status_code = 'ERROR') AS status_message
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND trace_id IN ${param.strings(matching.map((trace) => trace.trace_id))}
      GROUP BY trace_id`);

    return traces
      .map((trace) => {
        const startedAt = momentOf(trace.started_at);
        return {
          traceId: trace.trace_id,
          name: trace.name,
          serviceName: trace.service_name,
          startedAt,
          durationMs: momentOf(trace.ended_at).getTime() - startedAt.getTime(),
          failed: Boolean(trace.failed),
          statusMessage: textOrNull(trace.status_message),
        };
      })
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  }

  async logsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineLog[]> {
    const rows = await this.telemetry.rows<{
      id: string;
      timestamp: string;
      severity_number: number;
      severity_text: string;
      body: string;
      service_name: string;
      trace_id: string;
    }>(sql`
      SELECT id, timestamp, severity_number, severity_text, body, service_name, trace_id
      FROM logs
      WHERE project_id = ${param.uuid(projectId)}
        AND timestamp >= ${param.time(period.from)} AND timestamp <= ${param.time(period.to)}
        AND ${hasAnyAttribute(subject.attributeKeys, subject.identifier)}
      ORDER BY timestamp DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      id: row.id,
      timestamp: momentOf(row.timestamp),
      severityNumber: Number(row.severity_number),
      severityText: textOrNull(row.severity_text),
      body: textOrNull(row.body),
      serviceName: row.service_name,
      traceId: textOrNull(row.trace_id),
    }));
  }

  async recentEndUsers(projectId: string, since: Date, limit: number): Promise<EndUserActivity[]> {
    const rows = await this.telemetry.rows<{ identifier: string; last_seen_at: string; request_count: number; failed_request_count: number }>(sql`
      SELECT ${END_USER_OF_SPAN} AS identifier, max(start_time) AS last_seen_at,
        uniqExact(trace_id) AS request_count, uniqExactIf(trace_id, status_code = 'ERROR') AS failed_request_count
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND start_time >= ${param.time(since)} AND identifier IS NOT NULL
      GROUP BY identifier
      ORDER BY last_seen_at DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      identifier: row.identifier,
      lastSeenAt: momentOf(row.last_seen_at),
      requestCount: Number(row.request_count),
      failedRequestCount: Number(row.failed_request_count),
    }));
  }
}
