import { and, desc, eq, gte, inArray, isNotNull, lte, sql } from 'drizzle-orm';
import { logs, spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { EndUserActivity } from '../../application/dto/timeline-dto.js';
import type { Period, SubjectAttributes, SupportTelemetry } from '../../application/usecases/support-telemetry.js';
import type { TimelineLog, TimelineRequest } from '../../domain/timeline.js';
import { TimelineSubject } from '../../domain/timeline-subject.js';
import { hasAnyAttribute } from './attribute-conditions.js';

/**
 * The end user named by a span, by the same keys and order as TimelineSubject.endUserOf. The keys are constants
 * written into the SQL, not parameters, so GROUP BY sees the same expression as SELECT.
 */
export const endUserOfSpan = sql<string | null>`COALESCE(${sql.join(
  TimelineSubject.endUserAttributeKeys.map((key) => sql`${spans.attributes} ->> ${sql.raw(`'${key}'`)}`),
  sql`, `,
)})`;

export class DrizzleSupportTelemetry implements SupportTelemetry {
  constructor(private readonly database: Database) {}

  async requestsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineRequest[]> {
    const matching = await this.database
      .select({ traceId: spans.traceId, startedAt: sql<Date>`min(${spans.startTime})`.mapWith(spans.startTime) })
      .from(spans)
      .where(
        and(
          eq(spans.projectId, projectId),
          gte(spans.startTime, period.from),
          lte(spans.startTime, period.to),
          hasAnyAttribute([spans.attributes, spans.resourceAttributes], subject.attributeKeys, subject.identifier),
        ),
      )
      .groupBy(spans.traceId)
      .orderBy(desc(sql`min(${spans.startTime})`))
      .limit(limit);
    if (matching.length === 0) return [];

    // The request is the whole trace: told by its root span, failed when any of its spans failed.
    const traces = await this.database
      .select({
        traceId: spans.traceId,
        startedAt: sql<Date>`min(${spans.startTime})`.mapWith(spans.startTime),
        endedAt: sql<Date>`max(${spans.endTime})`.mapWith(spans.endTime),
        failed: sql<boolean>`bool_or(${spans.statusCode} = 'ERROR')`,
        name: sql<string>`(array_agg(${spans.name} ORDER BY (${spans.parentSpanId} IS NULL) DESC, ${spans.startTime}))[1]`,
        serviceName: sql<string>`(array_agg(${spans.serviceName} ORDER BY (${spans.parentSpanId} IS NULL) DESC, ${spans.startTime}))[1]`,
        statusMessage: sql<string | null>`(array_agg(${spans.statusMessage} ORDER BY ${spans.startTime}) FILTER (WHERE ${spans.statusCode} = 'ERROR'))[1]`,
      })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), inArray(spans.traceId, matching.map((trace) => trace.traceId))))
      .groupBy(spans.traceId);

    return traces
      .map((trace) => ({
        traceId: trace.traceId,
        name: trace.name,
        serviceName: trace.serviceName,
        startedAt: trace.startedAt,
        durationMs: trace.endedAt.getTime() - trace.startedAt.getTime(),
        failed: trace.failed,
        statusMessage: trace.statusMessage,
      }))
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  }

  async logsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineLog[]> {
    const rows = await this.database
      .select()
      .from(logs)
      .where(
        and(
          eq(logs.projectId, projectId),
          gte(logs.timestamp, period.from),
          lte(logs.timestamp, period.to),
          hasAnyAttribute([logs.attributes, logs.resourceAttributes], subject.attributeKeys, subject.identifier),
        ),
      )
      .orderBy(desc(logs.timestamp))
      .limit(limit);
    return rows.map((row) => ({
      id: row.id,
      timestamp: row.timestamp,
      severityNumber: Number(row.severityNumber),
      severityText: row.severityText,
      body: row.body,
      serviceName: row.serviceName,
      traceId: row.traceId,
    }));
  }

  async recentEndUsers(projectId: string, since: Date, limit: number): Promise<EndUserActivity[]> {
    const rows = await this.database
      .select({
        identifier: sql<string>`${endUserOfSpan}`,
        lastSeenAt: sql<Date>`max(${spans.startTime})`.mapWith(spans.startTime),
        requestCount: sql<number>`count(DISTINCT ${spans.traceId})`.mapWith(Number),
        failedRequestCount: sql<number>`count(DISTINCT ${spans.traceId}) FILTER (WHERE ${spans.statusCode} = 'ERROR')`.mapWith(Number),
      })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), gte(spans.startTime, since), isNotNull(endUserOfSpan)))
      .groupBy(endUserOfSpan)
      .orderBy(desc(sql`max(${spans.startTime})`))
      .limit(limit);
    return rows;
  }
}
