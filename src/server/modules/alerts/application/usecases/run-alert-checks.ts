import type { Alert } from '../../domain/alert.js';
import { AlertCheck } from '../../domain/alert-check.js';
import type { AlertChecksRun } from '../dto/alert-dto.js';
import { windowEndingAt } from './alert-period.js';
import type { AlertNotifier } from './alert-notifier.js';
import type { AlertQueryRunner } from './alert-query-runner.js';
import type { AlertRepository } from './alert-repository.js';
import type { Clock } from './clock.js';

/**
 * Checks every enabled alert whose frequency has passed: runs its query over its window, records the check and, when
 * the alert starts firing, notifies its channels. The scheduler runs it once a minute.
 */
export class RunAlertChecks {
  /** `reportFailure` receives what went wrong with one alert; the others are still checked. */
  constructor(
    private readonly alerts: AlertRepository,
    private readonly runner: AlertQueryRunner,
    private readonly notifier: AlertNotifier,
    private readonly clock: Clock,
    private readonly reportFailure: (failure: unknown, alertId: string) => void,
  ) {}

  async execute(): Promise<AlertChecksRun> {
    const now = this.clock.now();
    const due = (await this.alerts.findEnabled()).filter((alert) => alert.isDueAt(now));
    const run: AlertChecksRun = { checked: 0, triggered: 0 };

    for (const alert of due) {
      const triggered = await this.check(alert, now).catch((failure: unknown) => {
        this.reportFailure(failure, alert.id);
        return null;
      });
      if (triggered === null) continue;
      run.checked += 1;
      if (triggered) run.triggered += 1;
    }
    return run;
  }

  /** Whether the check triggered, or null when another checker recorded this check first. */
  private async check(alert: Alert, now: Date): Promise<boolean | null> {
    const { query, threshold } = alert.definition;
    const totals = await this.runner.totals(alert.projectId, query, windowEndingAt(alert.definition, now));
    const check = AlertCheck.of(threshold, query.calculation.operator, totals, now);

    const checkedBefore = alert.lastCheckedAt;
    const transition = alert.record(check);
    if (!(await this.alerts.recordCheck(alert, check, checkedBefore))) return null;
    if (transition !== null) {
      await this.alerts.recordTransition(alert, { event: transition, at: now, value: check.worstValue });
    }
    if (transition === 'triggered') {
      await this.notifier.notify(alert, check);
    }
    return check.triggered;
  }
}
