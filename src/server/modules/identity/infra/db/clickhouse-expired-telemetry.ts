import { projects } from '../../../../../infrastructure/database/schema/index.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import type { ExpiredTelemetry } from '../../application/usecases/expired-telemetry.js';
import type { ProjectRetention, TelemetryKind } from '../../domain/data-retention.js';

/** The moment column of each kind, the second key of its table's order. */
const TIME_OF: Readonly<Record<TelemetryKind, string>> = { logs: 'timestamp', spans: 'start_time', metrics: 'timestamp' };

/** Reads the retentions of the projects in Postgres and deletes their expired telemetry in ClickHouse. */
export class ClickHouseExpiredTelemetry implements ExpiredTelemetry {
  constructor(
    private readonly telemetry: TelemetryDatabase,
    private readonly db: Database,
  ) {}

  async retentions(): Promise<ProjectRetention[]> {
    const rows = await this.db.select({ projectId: projects.id, retentionDays: projects.retentionDays }).from(projects);
    return rows
      .map((row) => ({ projectId: row.projectId, retentionDays: Number.parseInt(row.retentionDays, 10) }))
      .filter((row) => Number.isInteger(row.retentionDays) && row.retentionDays > 0);
  }

  /**
   * One lightweight DELETE: ClickHouse marks the rows at once and drops them in its next merges. It runs only
   * when something expired, since every DELETE writes a mutation, however few rows it touches.
   */
  async deleteExpired(kind: TelemetryKind, projectId: string, before: Date): Promise<number> {
    const expired = sql`project_id = ${param.uuid(projectId)} AND ${raw(TIME_OF[kind])} < ${param.time(before)}`;
    const [row] = await this.telemetry.rows<{ expired: number }>(sql`SELECT count() AS expired FROM ${raw(kind)} WHERE ${expired}`);
    const count = Number(row?.expired ?? 0);
    if (count > 0) await this.telemetry.command(sql`DELETE FROM ${raw(kind)} WHERE ${expired}`);
    return count;
  }
}
