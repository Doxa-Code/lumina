import { eq, sql as drizzleSql } from 'drizzle-orm';
import { alertsExtended } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { type Fragment, param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { AlertRow, LogRow, MetricPoint, TraceRow } from '../../application/dto/dashboard-dto.js';
import type { Period, WidgetTelemetry } from '../../application/usecases/widget-telemetry.js';

const ofService = (serviceName: string | null): Fragment => (serviceName ? sql`AND service_name = ${param.string(serviceName)}` : sql``);

/** Reads the metrics, traces and logs of the widgets in ClickHouse and the alerts in Postgres. */
export class ClickHouseWidgetTelemetry implements WidgetTelemetry {
  constructor(
    private readonly telemetry: TelemetryDatabase,
    private readonly db: Database,
  ) {}

  async metricPoints(projectId: string, metricName: string, period: Period): Promise<MetricPoint[]> {
    const rows = await this.telemetry.rows<{ timestamp: string; value: number | null }>(sql`
      SELECT timestamp, value
      FROM metrics
      WHERE project_id = ${param.uuid(projectId)} AND metric_name = ${param.string(metricName)}
        AND timestamp >= ${param.time(period.from)} AND timestamp <= ${param.time(period.to)}
      ORDER BY timestamp`);
    return rows.map((row) => ({ timestamp: momentOf(row.timestamp), value: row.value === null ? null : Number(row.value) }));
  }

  async recentTraces(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<TraceRow[]> {
    const rows = await this.telemetry.rows<{
      id: string;
      trace_id: string;
      service_name: string;
      name: string;
      status_code: string;
      start_time: string;
      duration_ms: number;
    }>(sql`
      SELECT id, trace_id, service_name, name, status_code, start_time, duration_ms
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND parent_span_id = ''
        AND start_time >= ${param.time(period.from)} AND start_time <= ${param.time(period.to)}
        ${ofService(criteria.serviceName)}
      ORDER BY start_time DESC
      LIMIT ${param.int(criteria.limit)}`);
    return rows.map((row) => ({
      id: row.id,
      traceId: row.trace_id,
      serviceName: row.service_name,
      name: row.name,
      statusCode: row.status_code,
      startTime: momentOf(row.start_time),
      durationMs: row.duration_ms,
    }));
  }

  async recentLogs(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<LogRow[]> {
    const rows = await this.telemetry.rows<{
      id: string;
      timestamp: string;
      severity_number: number;
      severity_text: string;
      body: string;
      service_name: string;
    }>(sql`
      SELECT id, timestamp, severity_number, severity_text, body, service_name
      FROM logs
      WHERE project_id = ${param.uuid(projectId)}
        AND timestamp >= ${param.time(period.from)} AND timestamp <= ${param.time(period.to)}
        ${ofService(criteria.serviceName)}
      ORDER BY timestamp DESC
      LIMIT ${param.int(criteria.limit)}`);
    return rows.map((row) => ({
      id: row.id,
      timestamp: momentOf(row.timestamp),
      severityNumber: String(row.severity_number),
      severityText: textOrNull(row.severity_text),
      body: textOrNull(row.body),
      serviceName: row.service_name,
    }));
  }

  async latestAlerts(projectId: string, limit: number): Promise<AlertRow[]> {
    return this.db
      .select({
        id: alertsExtended.id,
        name: alertsExtended.name,
        severity: alertsExtended.severity,
        state: alertsExtended.state,
        lastTriggeredAt: alertsExtended.lastTriggeredAt,
      })
      .from(alertsExtended)
      .where(eq(alertsExtended.projectId, projectId))
      .orderBy(drizzleSql`${alertsExtended.lastTriggeredAt} desc nulls last`)
      .limit(limit);
  }
}
