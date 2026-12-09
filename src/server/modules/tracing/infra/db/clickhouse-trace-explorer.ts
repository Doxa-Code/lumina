import type { AttributeFilter } from '../../../../../shared/attribute-filter.js';
import { type Fragment, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { allOf, containing, hasAllAttributes } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { jsonOf, momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { SummaryPeriod } from '../../domain/summary-period.js';

/** A filter of the trace list looks for its traces among at most this many. */
const MATCHING_TRACES = 1000;

export interface TraceListCriteria {
  from?: Date;
  to?: Date;
  serviceName?: string;
  statusCode?: string;
  search?: string;
  attributes: readonly AttributeFilter[];
  limit: number;
  offset: number;
}

export type StatsInterval = '1m' | '5m' | '15m' | '1h' | '1d';

const INTERVALS: Readonly<Record<StatsInterval, string>> = {
  '1m': 'INTERVAL 1 MINUTE',
  '5m': 'INTERVAL 5 MINUTE',
  '15m': 'INTERVAL 15 MINUTE',
  '1h': 'INTERVAL 1 HOUR',
  '1d': 'INTERVAL 1 DAY',
};

interface SpanRow {
  id: string;
  trace_id: string;
  span_id: string;
  parent_span_id: string;
  service_name: string;
  service_namespace: string;
  service_version: string;
  name: string;
  kind: string;
  status_code: string;
  status_message: string;
  start_time: string;
  end_time: string;
  duration_ms: number;
  attributes: string;
  resource_attributes: string;
  events: string;
  links: string;
}

const iso = (text: string) => momentOf(text).toISOString();
const within = (from?: Date, to?: Date): Fragment =>
  allOf([from ? sql`start_time >= ${param.time(from)}` : undefined, to ? sql`start_time <= ${param.time(to)}` : undefined]);

/** The trace explorer of the app and the MCP tools: lists, opens and sums up traces, read in ClickHouse. */
export class ClickHouseTraceExplorer {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async list(projectId: string, criteria: TraceListCriteria) {
    const project = sql`project_id = ${param.uuid(projectId)}`;
    const period = within(criteria.from, criteria.to);
    // A trace matches the service and the attribute filters when any of its spans has them, not only the root span.
    const tracesWhere = (condition: Fragment) =>
      sql`trace_id IN (SELECT DISTINCT trace_id FROM spans WHERE ${project} AND ${period} AND ${condition} LIMIT ${param.int(MATCHING_TRACES)})`;
    const attributes = hasAllAttributes(criteria.attributes);

    const roots = await this.telemetry.rows<SpanRow>(sql`
      SELECT * FROM spans
      WHERE ${allOf([
        project,
        period,
        raw("parent_span_id = ''"),
        criteria.serviceName ? tracesWhere(sql`service_name = ${param.string(criteria.serviceName)}`) : undefined,
        attributes ? tracesWhere(attributes) : undefined,
        criteria.statusCode ? sql`status_code = ${param.string(criteria.statusCode)}` : undefined,
        criteria.search
          ? sql`(name LIKE ${param.string(containing(criteria.search))} OR trace_id LIKE ${param.string(containing(criteria.search))})`
          : undefined,
      ])}
      ORDER BY start_time DESC
      LIMIT ${param.int(criteria.limit)} OFFSET ${param.int(criteria.offset)}`);
    if (roots.length === 0) return [];

    const counts = await this.telemetry.rows<{ trace_id: string; span_count: number; error_count: number }>(sql`
      SELECT trace_id, count() AS span_count, countIf(status_code = 'ERROR') AS error_count
      FROM spans
      WHERE ${project} AND trace_id IN ${param.strings(roots.map((root) => root.trace_id))}
      GROUP BY trace_id`);
    const countOf = new Map(counts.map((count) => [count.trace_id, count]));

    return roots.map((span) => ({
      id: span.id,
      traceId: span.trace_id,
      spanId: span.span_id,
      serviceName: span.service_name,
      name: span.name,
      kind: span.kind,
      statusCode: span.status_code,
      startTime: iso(span.start_time),
      endTime: iso(span.end_time),
      durationMs: span.duration_ms,
      spanCount: Number(countOf.get(span.trace_id)?.span_count ?? 1),
      errorCount: Number(countOf.get(span.trace_id)?.error_count ?? 0),
      attributes: jsonOf(span.attributes, {}),
      resourceAttributes: jsonOf(span.resource_attributes, {}),
    }));
  }

  async get(projectId: string, traceId: string) {
    const spans = await this.telemetry.rows<SpanRow>(sql`
      SELECT * FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND trace_id = ${param.string(traceId)}
      ORDER BY start_time`);
    const [first] = spans;
    if (!first) return null;

    const root = spans.find((span) => !span.parent_span_id);
    const startTime = momentOf((root ?? first).start_time);
    const endTime = new Date(Math.max(...spans.map((span) => momentOf(span.end_time).getTime())));

    return {
      traceId,
      projectId,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      durationMs: endTime.getTime() - startTime.getTime(),
      spanCount: spans.length,
      errorCount: spans.filter((span) => span.status_code === 'ERROR').length,
      services: [...new Set(spans.map((span) => span.service_name))],
      spans: spans.map((span) => ({
        id: span.id,
        traceId: span.trace_id,
        spanId: span.span_id,
        parentSpanId: textOrNull(span.parent_span_id),
        serviceName: span.service_name,
        serviceNamespace: textOrNull(span.service_namespace),
        serviceVersion: textOrNull(span.service_version),
        name: span.name,
        kind: span.kind,
        statusCode: span.status_code,
        statusMessage: textOrNull(span.status_message),
        startTime: iso(span.start_time),
        endTime: iso(span.end_time),
        durationMs: span.duration_ms,
        attributes: jsonOf(span.attributes, {}),
        resourceAttributes: jsonOf(span.resource_attributes, {}),
        events: jsonOf(span.events, []),
        links: jsonOf(span.links, []),
      })),
    };
  }

  async services(projectId: string, period: SummaryPeriod) {
    const rows = await this.telemetry.rows<{
      service_name: string;
      span_count: number;
      trace_count: number;
      error_count: number;
      avg_duration: number;
      p99_duration: number;
      last_seen: string;
    }>(sql`
      SELECT service_name, count() AS span_count, uniqExact(trace_id) AS trace_count, countIf(status_code = 'ERROR') AS error_count,
        avg(duration_ms) AS avg_duration, quantile(0.99)(duration_ms) AS p99_duration, max(start_time) AS last_seen
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND ${within(period.from, period.to)}
      GROUP BY service_name
      ORDER BY span_count DESC`);
    return rows.map((row) => ({
      serviceName: row.service_name,
      spanCount: Number(row.span_count),
      traceCount: Number(row.trace_count),
      errorCount: Number(row.error_count),
      avgDurationMs: Number(row.avg_duration) || 0,
      p99DurationMs: Number(row.p99_duration) || 0,
      lastSeen: iso(row.last_seen),
    }));
  }

  async slowestEndpoints(projectId: string, period: SummaryPeriod, limit: number) {
    const rows = await this.telemetry.rows<{
      name: string;
      service_name: string;
      avg_duration: number;
      p95_duration: number;
      calls: number;
      error_count: number;
    }>(sql`
      SELECT name, service_name, avg(duration_ms) AS avg_duration, quantile(0.95)(duration_ms) AS p95_duration,
        count() AS calls, countIf(status_code = 'ERROR') AS error_count
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND ${within(period.from, period.to)} AND parent_span_id = ''
      GROUP BY name, service_name
      ORDER BY avg_duration DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      name: row.name,
      serviceName: row.service_name,
      avgDurationMs: Number(row.avg_duration) || 0,
      p95DurationMs: Number(row.p95_duration) || 0,
      count: Number(row.calls),
      errorCount: Number(row.error_count),
      errorRate: row.calls > 0 ? (Number(row.error_count) / Number(row.calls)) * 100 : 0,
    }));
  }

  async errorEndpoints(projectId: string, period: SummaryPeriod, limit: number) {
    const rows = await this.telemetry.rows<{
      name: string;
      service_name: string;
      calls: number;
      error_count: number;
      avg_duration: number;
      last_error: string;
    }>(sql`
      SELECT name, service_name, count() AS calls, countIf(status_code = 'ERROR') AS error_count,
        avg(duration_ms) AS avg_duration, maxIf(start_time, status_code = 'ERROR') AS last_error
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND ${within(period.from, period.to)} AND parent_span_id = ''
      GROUP BY name, service_name
      HAVING error_count > 0
      ORDER BY error_count DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      name: row.name,
      serviceName: row.service_name,
      count: Number(row.calls),
      errorCount: Number(row.error_count),
      errorRate: row.calls > 0 ? (Number(row.error_count) / Number(row.calls)) * 100 : 0,
      avgDurationMs: Number(row.avg_duration) || 0,
      lastError: iso(row.last_error),
    }));
  }

  async recentErrors(projectId: string, limit: number) {
    const rows = await this.telemetry.rows<SpanRow>(sql`
      SELECT trace_id, span_id, name, service_name, status_message, start_time, duration_ms
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND status_code = 'ERROR'
      ORDER BY start_time DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      traceId: row.trace_id,
      spanId: row.span_id,
      name: row.name,
      serviceName: row.service_name,
      statusMessage: textOrNull(row.status_message),
      startTime: iso(row.start_time),
      durationMs: row.duration_ms,
    }));
  }

  async stats(projectId: string, period: SummaryPeriod, interval: StatsInterval) {
    const rows = await this.telemetry.rows<{ bucket: string; span_count: number; error_count: number; avg_duration: number }>(sql`
      SELECT toStartOfInterval(start_time, ${raw(INTERVALS[interval])}) AS bucket, count() AS span_count,
        countIf(status_code = 'ERROR') AS error_count, avg(duration_ms) AS avg_duration
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND ${within(period.from, period.to)}
      GROUP BY bucket
      ORDER BY bucket`);
    return rows.map((row) => ({
      timestamp: iso(row.bucket),
      count: Number(row.span_count),
      errorCount: Number(row.error_count),
      avgDurationMs: Number(row.avg_duration),
    }));
  }
}
