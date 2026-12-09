import { and, desc, eq, gte, ilike, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import { logs, spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { SearchHit } from '../../application/dto/search-dto.js';
import type { SearchIndex } from '../../application/usecases/search-index.js';
import { TimelineSubject } from '../../domain/timeline-subject.js';
import { containing, hasAnyAttribute } from './attribute-conditions.js';
import { endUserOfSpan } from './drizzle-support-telemetry.js';

/** Text searches look at the last week of telemetry: older data would make every keystroke slow. */
const TEXT_SEARCH_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export class DrizzleSearchIndex implements SearchIndex {
  constructor(
    private readonly database: Database,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private get since(): Date {
    return new Date(this.now().getTime() - TEXT_SEARCH_DAYS * DAY_MS);
  }

  async traceById(projectId: string, traceId: string): Promise<SearchHit | null> {
    return this.traceWhere(projectId, eq(spans.traceId, traceId));
  }

  async traceBySpanId(projectId: string, spanId: string): Promise<SearchHit | null> {
    const [span] = await this.database
      .select({ traceId: spans.traceId })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), eq(spans.spanId, spanId)))
      .limit(1);
    return span ? this.traceWhere(projectId, eq(spans.traceId, span.traceId)) : null;
  }

  private async traceWhere(projectId: string, condition: ReturnType<typeof eq>): Promise<SearchHit | null> {
    const [trace] = await this.database
      .select({
        traceId: spans.traceId,
        startedAt: sql<Date>`min(${spans.startTime})`.mapWith(spans.startTime),
        name: sql<string>`(array_agg(${spans.name} ORDER BY (${spans.parentSpanId} IS NULL) DESC, ${spans.startTime}))[1]`,
        spanCount: sql<number>`count(*)`.mapWith(Number),
      })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), condition))
      .groupBy(spans.traceId);
    if (!trace) return null;
    return { type: 'trace', id: trace.traceId, title: trace.name, detail: `${trace.spanCount} spans`, at: trace.startedAt };
  }

  async endUsers(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    // An exact identifier is found through the attribute indexes; anything else by a part of it.
    const exact = hasAnyAttribute([spans.attributes], TimelineSubject.endUserAttributeKeys, text);
    const rows = await this.database
      .select({ identifier: sql<string>`${endUserOfSpan}`, lastSeenAt: sql<Date>`max(${spans.startTime})`.mapWith(spans.startTime) })
      .from(spans)
      .where(
        and(
          eq(spans.projectId, projectId),
          gte(spans.startTime, this.since),
          isNotNull(endUserOfSpan),
          or(exact, sql`${endUserOfSpan} ILIKE ${containing(text)}`),
        ),
      )
      .groupBy(endUserOfSpan)
      .orderBy(desc(sql`max(${spans.startTime})`))
      .limit(limit);
    return rows.map((row) => ({ type: 'end-user', id: row.identifier, title: row.identifier, detail: null, at: row.lastSeenAt }));
  }

  async errorGroups(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.database
      .select()
      .from(errorGroups)
      .where(and(eq(errorGroups.projectId, projectId), or(ilike(errorGroups.title, containing(text)), ilike(errorGroups.type, containing(text)))))
      .orderBy(desc(errorGroups.lastSeenAt))
      .limit(limit);
    return rows.map((row) => ({ type: 'error-group', id: row.id, title: row.title, detail: row.type, at: row.lastSeenAt }));
  }

  async services(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.database
      .select({ serviceName: spans.serviceName, lastSeenAt: sql<Date>`max(${spans.startTime})`.mapWith(spans.startTime) })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), gte(spans.startTime, this.since), ilike(spans.serviceName, containing(text))))
      .groupBy(spans.serviceName)
      .orderBy(desc(sql`max(${spans.startTime})`))
      .limit(limit);
    return rows.map((row) => ({ type: 'service', id: row.serviceName, title: row.serviceName, detail: null, at: row.lastSeenAt }));
  }

  async requests(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.database
      .select({ traceId: spans.traceId, name: spans.name, serviceName: spans.serviceName, startedAt: spans.startTime })
      .from(spans)
      .where(and(eq(spans.projectId, projectId), gte(spans.startTime, this.since), isNull(spans.parentSpanId), ilike(spans.name, containing(text))))
      .orderBy(desc(spans.startTime))
      .limit(limit);
    return rows.map((row) => ({ type: 'request', id: row.traceId, title: row.name, detail: row.serviceName, at: row.startedAt }));
  }

  async logs(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.database
      .select({ id: logs.id, body: logs.body, serviceName: logs.serviceName, timestamp: logs.timestamp, traceId: logs.traceId })
      .from(logs)
      .where(and(eq(logs.projectId, projectId), gte(logs.timestamp, this.since), ilike(logs.body, containing(text))))
      .orderBy(desc(logs.timestamp))
      .limit(limit);
    return rows.map((row) => ({ type: 'log', id: row.id, title: (row.body ?? '').slice(0, 200), detail: row.serviceName, at: row.timestamp, traceId: row.traceId }));
  }
}
