import type { AlertRepository, AlertTransitionRecord } from '../../application/usecases/alert-repository.js';
import { Alert } from '../../domain/alert.js';
import type { AlertCheck } from '../../domain/alert-check.js';

/** The alerts kept in memory, for the tests of the use cases. */
export class InMemoryAlertRepository implements AlertRepository {
  private readonly alerts = new Map<string, Alert>();
  private readonly checks = new Map<string, AlertCheck[]>();
  private readonly transitions = new Map<string, AlertTransitionRecord[]>();

  async findById(projectId: string, id: string): Promise<Alert | null> {
    const alert = this.alerts.get(id);
    return alert && alert.projectId === projectId ? Alert.reconstitute(alert.snapshot()) : null;
  }

  async findEnabled(): Promise<Alert[]> {
    return [...this.alerts.values()].filter((alert) => alert.enabled).map((alert) => Alert.reconstitute(alert.snapshot()));
  }

  async save(alert: Alert): Promise<void> {
    const stored = this.alerts.get(alert.id)?.snapshot();
    const { definition, updatedAt } = alert.snapshot();
    this.alerts.set(alert.id, Alert.reconstitute(stored ? { ...stored, definition, updatedAt } : alert.snapshot()));
  }

  async recordCheck(alert: Alert, check: AlertCheck, checkedBefore: Date | null): Promise<boolean> {
    const stored = this.alerts.get(alert.id)?.snapshot();
    if (!stored || stored.lastCheckedAt?.getTime() !== checkedBefore?.getTime()) return false;
    const { state, lastCheckedAt, lastTriggeredAt } = alert.snapshot();
    this.alerts.set(alert.id, Alert.reconstitute({ ...stored, state, lastCheckedAt, lastTriggeredAt }));
    this.checks.set(alert.id, [check, ...(this.checks.get(alert.id) ?? [])]);
    return true;
  }

  async latestChecks(alertId: string, limit: number): Promise<AlertCheck[]> {
    return (this.checks.get(alertId) ?? []).slice(0, limit);
  }

  async recordTransition(alert: Alert, transition: AlertTransitionRecord): Promise<void> {
    this.transitions.set(alert.id, [transition, ...(this.transitions.get(alert.id) ?? [])]);
  }

  async latestTransitions(alertId: string, limit: number): Promise<AlertTransitionRecord[]> {
    return (this.transitions.get(alertId) ?? []).slice(0, limit);
  }

  all(): Alert[] {
    return [...this.alerts.values()];
  }

  /** The changes of state of the alert, oldest first. */
  transitionsOf(alertId: string): Array<AlertTransitionRecord['event']> {
    return (this.transitions.get(alertId) ?? []).map((transition) => transition.event).reverse();
  }
}
