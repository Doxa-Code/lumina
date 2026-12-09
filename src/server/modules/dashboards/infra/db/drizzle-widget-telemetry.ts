import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { alertsExtended } from '../../../../../infrastructure/database/schema/query.js';
import { logs, metrics, spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { AlertRow, LogRow, MetricPoint, TraceRow } from '../../application/dto/dashboard-dto.js';
import type { Period, WidgetTelemetry } from '../../application/usecases/widget-telemetry.js';

export class DrizzleWidgetTelemetry implements WidgetTelemetry {
  constructor(private readonly db: Database) {}

  async metricPoints(projectId: string, metricName: string, period: Period): Promise<MetricPoint[]> {
    const rows = await this.db
      .select({ timestamp: metrics.timestamp, value: sql<number | null>`coalesce(${metrics.valueDouble}, ${metrics.valueInt}::double precision)` })
      .from(metrics)
      .where(
        and(eq(metrics.projectId, projectId), eq(metrics.metricName, metricName), gte(metrics.timestamp, period.from), lte(metrics.timestamp, period.to)),
      )
      .orderBy(metrics.timestamp);
    return rows.map((row) => ({ timestamp: row.timestamp, value: row.value === null ? null : Number(row.value) }));
  }

  async recentTraces(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<TraceRow[]> {
    const conditions = [eq(spans.projectId, projectId), gte(spans.startTime, period.from), lte(spans.startTime, period.to), isNull(spans.parentSpanId)];
    if (criteria.serviceName) conditions.push(eq(spans.serviceName, criteria.serviceName));

    return this.db
      .select({
        id: spans.id,
        traceId: spans.traceId,
        serviceName: spans.serviceName,
        name: spans.name,
        statusCode: spans.statusCode,
        startTime: spans.startTime,
        durationMs: spans.durationMs,
      })
      .from(spans)
      .where(and(...conditions))
      .orderBy(desc(spans.startTime))
      .limit(criteria.limit);
  }

  async recentLogs(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<LogRow[]> {
    const conditions = [eq(logs.projectId, projectId), gte(logs.timestamp, period.from), lte(logs.timestamp, period.to)];
    if (criteria.serviceName) conditions.push(eq(logs.serviceName, criteria.serviceName));

    return this.db
      .select({
        id: logs.id,
        timestamp: logs.timestamp,
        severityNumber: logs.severityNumber,
        severityText: logs.severityText,
        body: logs.body,
        serviceName: logs.serviceName,
      })
      .from(logs)
      .where(and(...conditions))
      .orderBy(desc(logs.timestamp))
      .limit(criteria.limit);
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
      .orderBy(sql`${alertsExtended.lastTriggeredAt} desc nulls last`)
      .limit(limit);
  }
}
