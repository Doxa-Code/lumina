import { LATEST_CHECKS_SHOWN } from '../../../../../shared/alert-definition.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { AlertNotFoundError } from '../../domain/alert-errors.js';
import type { AlertView, GetAlertInput } from '../dto/alert-dto.js';
import type { AlertRepository } from './alert-repository.js';

const HISTORY_SHOWN = 20;

export class GetAlert {
  constructor(private readonly alerts: AlertRepository) {}

  async execute(input: GetAlertInput): Promise<Either<AlertNotFoundError, AlertView>> {
    const alert = await this.alerts.findById(input.projectId, input.id);
    if (!alert) return left(new AlertNotFoundError());

    const [checks, history] = await Promise.all([
      this.alerts.latestChecks(alert.id, LATEST_CHECKS_SHOWN),
      this.alerts.latestTransitions(alert.id, HISTORY_SHOWN),
    ]);
    const { definition, enabled, state, lastCheckedAt, lastTriggeredAt, createdAt, updatedAt } = alert.snapshot();

    return right({
      id: alert.id,
      definition,
      enabled,
      state,
      lastCheckedAt,
      lastTriggeredAt,
      createdAt,
      updatedAt,
      latestChecks: checks.map((check) => ({ checkedAt: check.checkedAt, triggered: check.triggered, value: check.worstValue })),
      history,
    });
  }
}
