import { type SQL, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { logs, metrics, projects, spans } from '../../../../../infrastructure/database/schema/index.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { ExpiredTelemetry } from '../../application/usecases/expired-telemetry.js';
import type { ProjectRetention, TelemetryKind } from '../../domain/data-retention.js';

/** The ids of at most `limit` rows the project recorded before the moment, found through its (project, time) index. */
function expiredIds(table: PgTable, id: PgColumn, projectColumn: PgColumn, time: PgColumn, projectId: string, before: Date, limit: number): SQL {
  return sql`${id} IN (
    SELECT ${id} FROM ${table}
    WHERE ${projectColumn} = ${projectId} AND ${time} < ${before.toISOString()}::timestamptz
    LIMIT ${limit}
  )`;
}

export class DrizzleExpiredTelemetry implements ExpiredTelemetry {
  constructor(private readonly db: Database) {}

  async retentions(): Promise<ProjectRetention[]> {
    const rows = await this.db.select({ projectId: projects.id, retentionDays: projects.retentionDays }).from(projects);
    return rows
      .map((row) => ({ projectId: row.projectId, retentionDays: Number.parseInt(row.retentionDays, 10) }))
      .filter((row) => Number.isInteger(row.retentionDays) && row.retentionDays > 0);
  }

  async deleteExpired(kind: TelemetryKind, projectId: string, before: Date, limit: number): Promise<number> {
    const deleted = await this.deleteFrom(kind, projectId, before, limit);
    return deleted.length;
  }

  private deleteFrom(kind: TelemetryKind, projectId: string, before: Date, limit: number) {
    switch (kind) {
      case 'logs':
        return this.db.delete(logs).where(expiredIds(logs, logs.id, logs.projectId, logs.timestamp, projectId, before, limit)).returning({ id: logs.id });
      case 'spans':
        return this.db.delete(spans).where(expiredIds(spans, spans.id, spans.projectId, spans.startTime, projectId, before, limit)).returning({ id: spans.id });
      case 'metrics':
        return this.db
          .delete(metrics)
          .where(expiredIds(metrics, metrics.id, metrics.projectId, metrics.timestamp, projectId, before, limit))
          .returning({ id: metrics.id });
    }
  }
}
