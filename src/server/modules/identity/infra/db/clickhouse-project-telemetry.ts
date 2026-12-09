import { param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { TelemetryDatabase } from '../../../../kernel/infra/db/telemetry-database.js';
import { TELEMETRY_KINDS } from '../../domain/data-retention.js';

export interface StoredTelemetry {
  traces: number;
  logs: number;
  metrics: number;
}

/** The telemetry a project keeps in ClickHouse: how much of it there is, and erasing all of it. */
export class ClickHouseProjectTelemetry {
  constructor(private readonly telemetry: TelemetryDatabase) {}

  async counts(projectId: string): Promise<StoredTelemetry> {
    const [row] = await this.telemetry.rows<{ spans: number; logs: number; metrics: number }>(sql`
      SELECT
        (SELECT count() FROM spans WHERE project_id = ${param.uuid(projectId)}) AS spans,
        (SELECT count() FROM logs WHERE project_id = ${param.uuid(projectId)}) AS logs,
        (SELECT count() FROM metrics WHERE project_id = ${param.uuid(projectId)}) AS metrics`);
    return { traces: Number(row?.spans ?? 0), logs: Number(row?.logs ?? 0), metrics: Number(row?.metrics ?? 0) };
  }

  /** Lightweight DELETEs: the rows are hidden at once and dropped by the next merges. */
  async erase(projectId: string): Promise<void> {
    for (const kind of TELEMETRY_KINDS) {
      await this.telemetry.command(sql`DELETE FROM ${raw(kind)} WHERE project_id = ${param.uuid(projectId)}`);
    }
  }
}
