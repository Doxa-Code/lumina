import { and, asc, eq, gte, lte, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { logs, spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { SpanLog } from '../../application/dto/tracing-dto.js';
import type { ServiceCalls } from '../../application/usecases/service-calls.js';
import type { SpanLogs } from '../../application/usecases/span-logs.js';
import type { ServiceCallTally } from '../../domain/service-dependency.js';
import type { ServiceMapPeriod } from '../../domain/service-map-period.js';

const parents = alias(spans, 'parent');

export class DrizzleTracingTelemetry implements ServiceCalls, SpanLogs {
  constructor(private readonly database: Database) {}

  async tallies(projectId: string, period: ServiceMapPeriod): Promise<ServiceCallTally[]> {
    // Grouped by both services, a call within one service included: the domain decides what is a dependency.
    const rows = await this.database
      .select({
        callerService: parents.serviceName,
        calleeService: spans.serviceName,
        callCount: sql<number>`count(*)`.mapWith(Number),
        errorCount: sql<number>`count(*) filter (where ${spans.statusCode} = 'ERROR')`.mapWith(Number),
        totalDurationMs: sql<number>`coalesce(sum(${spans.durationMs}), 0)`.mapWith(Number),
      })
      .from(spans)
      .innerJoin(
        parents,
        and(eq(parents.projectId, spans.projectId), eq(parents.traceId, spans.traceId), eq(parents.spanId, spans.parentSpanId)),
      )
      .where(and(eq(spans.projectId, projectId), gte(spans.startTime, period.from), lte(spans.startTime, period.to)))
      .groupBy(parents.serviceName, spans.serviceName);

    return rows;
  }

  async of(projectId: string, traceId: string, spanId: string, limit: number): Promise<SpanLog[]> {
    const rows = await this.database
      .select()
      .from(logs)
      .where(and(eq(logs.projectId, projectId), eq(logs.traceId, traceId), eq(logs.spanId, spanId)))
      .orderBy(asc(logs.timestamp))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      traceId,
      spanId,
      serviceName: row.serviceName,
      timestamp: row.timestamp,
      severityNumber: Number.parseInt(row.severityNumber, 10),
      severityText: row.severityText,
      body: row.body,
      attributes: row.attributes,
    }));
  }
}
