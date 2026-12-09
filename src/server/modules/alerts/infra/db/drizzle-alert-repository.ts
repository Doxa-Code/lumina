import { and, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { alertHistory, alertsExtended } from '../../../../../infrastructure/database/schema/query.js';
import type { AlertRepository, AlertTransitionRecord } from '../../application/usecases/alert-repository.js';
import type { Alert } from '../../domain/alert.js';
import { AlertCheck } from '../../domain/alert-check.js';
import { alertOfRow, rowOfAlert } from './alert-row-mapper.js';
import { alertChecks } from './schema.js';

/** Checks older than this are dropped when the alert records a new one: an alert checked every minute keeps a week. */
const CHECK_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

const valueText = (value: number | null) => (value === null ? null : String(value));

export class DrizzleAlertRepository implements AlertRepository {
  constructor(private readonly db: Database) {}

  async findById(projectId: string, id: string): Promise<Alert | null> {
    const [row] = await this.db
      .select()
      .from(alertsExtended)
      .where(and(eq(alertsExtended.projectId, projectId), eq(alertsExtended.id, id)))
      .limit(1);
    return row ? alertOfRow(row) : null;
  }

  async findEnabled(): Promise<Alert[]> {
    const rows = await this.db.select().from(alertsExtended).where(eq(alertsExtended.enabled, true));
    return rows.map(alertOfRow);
  }

  async save(alert: Alert): Promise<void> {
    const row = rowOfAlert(alert);
    const definition = {
      name: row.name,
      description: row.description,
      dataSource: row.dataSource,
      queryConfig: row.queryConfig,
      conditionType: row.conditionType,
      threshold: row.threshold,
      severity: row.severity,
      notificationChannelIds: row.notificationChannelIds,
      evaluationInterval: row.evaluationInterval,
      windowMinutes: row.windowMinutes,
      updatedAt: row.updatedAt,
    };
    await this.db.insert(alertsExtended).values(row).onConflictDoUpdate({ target: alertsExtended.id, set: definition });
  }

  async recordCheck(alert: Alert, check: AlertCheck, checkedBefore: Date | null): Promise<boolean> {
    const { state, lastEvaluatedAt, lastTriggeredAt } = rowOfAlert(alert);
    // Compared to the millisecond, as a Date reads it: a finer stored time would never match and stall the alert.
    const checkedAsRead =
      checkedBefore === null
        ? isNull(alertsExtended.lastEvaluatedAt)
        : sql`date_trunc('milliseconds', ${alertsExtended.lastEvaluatedAt}) = ${checkedBefore.toISOString()}::timestamptz`;
    const recorded = await this.db
      .update(alertsExtended)
      .set({ state, lastEvaluatedAt, lastTriggeredAt })
      .where(and(eq(alertsExtended.id, alert.id), checkedAsRead))
      .returning({ id: alertsExtended.id });
    if (recorded.length === 0) return false;

    const alertId = alert.id;
    await this.db.insert(alertChecks).values({
      alertId,
      checkedAt: check.checkedAt,
      triggered: check.triggered,
      value: check.worstValue,
      groups: [...check.groups],
    });
    const oldest = new Date(check.checkedAt.getTime() - CHECK_RETENTION_MS);
    await this.db.delete(alertChecks).where(and(eq(alertChecks.alertId, alertId), lt(alertChecks.checkedAt, oldest)));
    return true;
  }

  async latestChecks(alertId: string, limit: number): Promise<AlertCheck[]> {
    const rows = await this.db
      .select()
      .from(alertChecks)
      .where(eq(alertChecks.alertId, alertId))
      .orderBy(desc(alertChecks.checkedAt))
      .limit(limit);
    return rows.map((row) => AlertCheck.restore(row.checkedAt, row.groups, row.value));
  }

  async recordTransition(alert: Alert, transition: AlertTransitionRecord): Promise<void> {
    const { threshold } = alert.definition;
    await this.db.insert(alertHistory).values({
      alertId: alert.id,
      event: transition.event,
      previousState: transition.event === 'triggered' ? 'ok' : 'firing',
      newState: transition.event === 'triggered' ? 'firing' : 'ok',
      value: valueText(transition.value),
      threshold: String(threshold.value),
      message: `${transition.event === 'triggered' ? 'Breached' : 'Back within'} ${threshold.operator} ${threshold.value}`,
      timestamp: transition.at,
    });
  }

  async latestTransitions(alertId: string, limit: number): Promise<AlertTransitionRecord[]> {
    const rows = await this.db
      .select()
      .from(alertHistory)
      .where(eq(alertHistory.alertId, alertId))
      .orderBy(desc(alertHistory.timestamp))
      .limit(limit);
    // The older alerting also recorded acknowledgements and silences: the history of checks shows only the transitions.
    return rows.flatMap((row) =>
      row.event === 'triggered' || row.event === 'resolved'
        ? [{ event: row.event, at: row.timestamp, value: row.value === null ? null : Number(row.value) }]
        : [],
    );
  }
}
