import { and, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { UptimeCheckOutput } from '../../application/dto/uptime-dto.js';
import type { UptimeCheckLog, UptimeMonitorRepository } from '../../application/usecases/uptime-ports.js';
import type { DailyCheckCount } from '../../domain/daily-uptime.js';
import { type CheckOutcome, UptimeMonitor } from '../../domain/uptime-monitor.js';
import { uptimeChecks, uptimeMonitors } from './schema.js';

export class DrizzleUptimeMonitorRepository implements UptimeMonitorRepository {
  constructor(private readonly database: Database) {}

  async findById(projectId: string, id: string): Promise<UptimeMonitor | null> {
    const [row] = await this.database
      .select()
      .from(uptimeMonitors)
      .where(and(eq(uptimeMonitors.projectId, projectId), eq(uptimeMonitors.id, id)))
      .limit(1);
    return row ? UptimeMonitor.restore(row) : null;
  }

  async listByProject(projectId: string): Promise<UptimeMonitor[]> {
    const rows = await this.database.select().from(uptimeMonitors).where(eq(uptimeMonitors.projectId, projectId)).orderBy(asc(uptimeMonitors.name));
    return rows.map((row) => UptimeMonitor.restore(row));
  }

  async listDue(now: Date, limit: number): Promise<UptimeMonitor[]> {
    const rows = await this.database.select().from(uptimeMonitors).where(lte(uptimeMonitors.nextCheckAt, now)).orderBy(asc(uptimeMonitors.nextCheckAt)).limit(limit);
    return rows.map((row) => UptimeMonitor.restore(row));
  }

  async save(monitor: UptimeMonitor): Promise<void> {
    const { id, projectId, createdAt, ...changes } = monitor.snapshot();
    await this.database
      .insert(uptimeMonitors)
      .values({ id, projectId, createdAt, ...changes })
      .onConflictDoUpdate({ target: uptimeMonitors.id, set: changes });
  }

  async delete(projectId: string, id: string): Promise<boolean> {
    const deleted = await this.database
      .delete(uptimeMonitors)
      .where(and(eq(uptimeMonitors.projectId, projectId), eq(uptimeMonitors.id, id)))
      .returning({ id: uptimeMonitors.id });
    return deleted.length > 0;
  }
}

export class DrizzleUptimeCheckLog implements UptimeCheckLog {
  constructor(private readonly database: Database) {}

  async record(id: string, monitorId: string, outcome: CheckOutcome, at: Date): Promise<void> {
    await this.database.insert(uptimeChecks).values({
      id,
      monitorId,
      checkedAt: at,
      outcome: outcome.up ? 'up' : 'down',
      statusCode: outcome.statusCode,
      responseMs: outcome.responseMs,
      failureReason: outcome.failureReason,
    });
  }

  async dailyCounts(monitorIds: readonly string[], from: Date): Promise<Array<DailyCheckCount & { monitorId: string }>> {
    if (monitorIds.length === 0) return [];
    const day = sql<string>`to_char(${uptimeChecks.checkedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
    return this.database
      .select({
        monitorId: uptimeChecks.monitorId,
        day,
        checks: sql<number>`count(*)`.mapWith(Number),
        failures: sql<number>`count(*) FILTER (WHERE ${uptimeChecks.outcome} = 'down')`.mapWith(Number),
      })
      .from(uptimeChecks)
      .where(and(inArray(uptimeChecks.monitorId, [...monitorIds]), gte(uptimeChecks.checkedAt, from)))
      .groupBy(uptimeChecks.monitorId, day);
  }

  async recent(monitorId: string, limit: number): Promise<UptimeCheckOutput[]> {
    const rows = await this.database.select().from(uptimeChecks).where(eq(uptimeChecks.monitorId, monitorId)).orderBy(desc(uptimeChecks.checkedAt)).limit(limit);
    return rows.map((row) => ({
      checkedAt: row.checkedAt,
      up: row.outcome === 'up',
      statusCode: row.statusCode,
      responseMs: row.responseMs,
      failureReason: row.failureReason,
    }));
  }
}
