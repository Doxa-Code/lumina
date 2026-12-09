import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { type Fragment, param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { containing, hasAnyAttribute } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { momentOf, textOrNull } from '../../../../kernel/infra/db/telemetry-rows.js';
import type { SearchHit } from '../../application/dto/search-dto.js';
import type { SearchIndex } from '../../application/usecases/search-index.js';
import { TimelineSubject } from '../../domain/timeline-subject.js';
import { END_USER_OF_SPAN, ROOT_FIRST } from './clickhouse-support-telemetry.js';

/** Text searches look at the last week of telemetry: older data would make every keystroke slow. */
const TEXT_SEARCH_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Searches the telemetry in ClickHouse and the error groups in Postgres. */
export class ClickHouseSearchIndex implements SearchIndex {
  constructor(
    private readonly telemetry: TelemetryDatabase,
    private readonly database: Database,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private get since(): Date {
    return new Date(this.now().getTime() - TEXT_SEARCH_DAYS * DAY_MS);
  }

  async traceById(projectId: string, traceId: string): Promise<SearchHit | null> {
    return this.traceWhere(projectId, sql`trace_id = ${param.string(traceId)}`);
  }

  async traceBySpanId(projectId: string, spanId: string): Promise<SearchHit | null> {
    const [span] = await this.telemetry.rows<{ trace_id: string }>(sql`
      SELECT trace_id FROM spans WHERE project_id = ${param.uuid(projectId)} AND span_id = ${param.string(spanId)} LIMIT 1`);
    return span ? this.traceWhere(projectId, sql`trace_id = ${param.string(span.trace_id)}`) : null;
  }

  private async traceWhere(projectId: string, condition: Fragment): Promise<SearchHit | null> {
    const [trace] = await this.telemetry.rows<{ trace_id: string; started_at: string; name: string; span_count: number }>(sql`
      SELECT trace_id, min(start_time) AS started_at, argMin(name, ${ROOT_FIRST}) AS name, count() AS span_count
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND ${condition}
      GROUP BY trace_id
      LIMIT 1`);
    if (!trace) return null;
    return { type: 'trace', id: trace.trace_id, title: trace.name, detail: `${trace.span_count} spans`, at: momentOf(trace.started_at) };
  }

  async endUsers(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.telemetry.rows<{ identifier: string; last_seen_at: string }>(sql`
      SELECT ${END_USER_OF_SPAN} AS identifier, max(start_time) AS last_seen_at
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND start_time >= ${param.time(this.since)} AND identifier IS NOT NULL
        AND (${hasAnyAttribute(TimelineSubject.endUserAttributeKeys, text)} OR identifier ILIKE ${param.string(containing(text))})
      GROUP BY identifier
      ORDER BY last_seen_at DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({ type: 'end-user', id: row.identifier, title: row.identifier, detail: null, at: momentOf(row.last_seen_at) }));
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
    const rows = await this.telemetry.rows<{ service_name: string; last_seen_at: string }>(sql`
      SELECT service_name, max(start_time) AS last_seen_at
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND start_time >= ${param.time(this.since)}
        AND service_name ILIKE ${param.string(containing(text))}
      GROUP BY service_name
      ORDER BY last_seen_at DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({ type: 'service', id: row.service_name, title: row.service_name, detail: null, at: momentOf(row.last_seen_at) }));
  }

  async requests(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.telemetry.rows<{ trace_id: string; name: string; service_name: string; start_time: string }>(sql`
      SELECT trace_id, name, service_name, start_time
      FROM spans
      WHERE project_id = ${param.uuid(projectId)} AND start_time >= ${param.time(this.since)} AND parent_span_id = ''
        AND name ILIKE ${param.string(containing(text))}
      ORDER BY start_time DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({ type: 'request', id: row.trace_id, title: row.name, detail: row.service_name, at: momentOf(row.start_time) }));
  }

  async logs(projectId: string, text: string, limit: number): Promise<SearchHit[]> {
    const rows = await this.telemetry.rows<{ id: string; body: string; service_name: string; timestamp: string; trace_id: string }>(sql`
      SELECT id, body, service_name, timestamp, trace_id
      FROM logs
      WHERE project_id = ${param.uuid(projectId)} AND timestamp >= ${param.time(this.since)}
        AND body ILIKE ${param.string(containing(text))}
      ORDER BY timestamp DESC
      LIMIT ${param.int(limit)}`);
    return rows.map((row) => ({
      type: 'log',
      id: row.id,
      title: row.body.slice(0, 200),
      detail: row.service_name,
      at: momentOf(row.timestamp),
      traceId: textOrNull(row.trace_id),
    }));
  }
}
