import { and, asc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import { spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { NewErrorGroup } from '../../application/dto/deployment-dto.js';
import type { DeploymentTelemetry } from '../../application/usecases/deployment-telemetry.js';
import type { RequestCounts } from '../../domain/deployment-impact.js';

export class DrizzleDeploymentTelemetry implements DeploymentTelemetry {
  constructor(private readonly database: Database) {}

  async requestCounts(projectId: string, serviceName: string, from: Date, to: Date): Promise<RequestCounts> {
    const [row] = await this.database
      .select({
        requests: sql<number>`count(*)`.mapWith(Number),
        failedRequests: sql<number>`count(*) FILTER (WHERE ${spans.statusCode} = 'ERROR')`.mapWith(Number),
      })
      .from(spans)
      .where(
        and(
          eq(spans.projectId, projectId),
          eq(spans.serviceName, serviceName),
          isNull(spans.parentSpanId),
          gte(spans.startTime, from),
          lt(spans.startTime, to),
        ),
      );
    return { requests: row?.requests ?? 0, failedRequests: row?.failedRequests ?? 0 };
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
          sql`${errorGroups.services} @> ${JSON.stringify([serviceName])}::jsonb`,
        ),
      )
      .orderBy(asc(errorGroups.firstSeenAt))
      .limit(limit);
  }
}
