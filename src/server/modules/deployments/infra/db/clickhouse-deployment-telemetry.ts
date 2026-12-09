import { and, asc, eq, gte, lt, sql as drizzleSql } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { param, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import type { NewErrorGroup } from '../../application/dto/deployment-dto.js';
import type { DeploymentTelemetry } from '../../application/usecases/deployment-telemetry.js';
import type { RequestCounts } from '../../domain/deployment-impact.js';

/** Counts the requests of a deployment window in the spans (ClickHouse) and reads its new error groups (Postgres). */
export class ClickHouseDeploymentTelemetry implements DeploymentTelemetry {
  constructor(
    private readonly telemetry: TelemetryDatabase,
    private readonly database: Database,
  ) {}

  async requestCounts(projectId: string, serviceName: string, from: Date, to: Date): Promise<RequestCounts> {
    const [row] = await this.telemetry.rows<{ requests: number; failed_requests: number }>(sql`
      SELECT count() AS requests, countIf(status_code = 'ERROR') AS failed_requests
      FROM spans
      WHERE project_id = ${param.uuid(projectId)}
        AND service_name = ${param.string(serviceName)}
        AND parent_span_id = ''
        AND start_time >= ${param.time(from)} AND start_time < ${param.time(to)}`);
    return { requests: Number(row?.requests ?? 0), failedRequests: Number(row?.failed_requests ?? 0) };
  }

  async errorGroupsFirstSeen(projectId: string, serviceName: string, from: Date, to: Date, limit: number): Promise<NewErrorGroup[]> {
    return this.database
      .select({ id: errorGroups.id, title: errorGroups.title, firstSeenAt: errorGroups.firstSeenAt })
      .from(errorGroups)
      .where(
        and(
          eq(errorGroups.projectId, projectId),
          gte(errorGroups.firstSeenAt, from),
          lt(errorGroups.firstSeenAt, to),
          drizzleSql`${errorGroups.services} @> ${JSON.stringify([serviceName])}::jsonb`,
        ),
      )
      .orderBy(asc(errorGroups.firstSeenAt))
      .limit(limit);
  }
}
