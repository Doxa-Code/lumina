import { type Either, right } from '../../../../../shared/either.js';
import { validateAlertDefinition } from '../../domain/alert.js';
import { AlertCheck } from '../../domain/alert-check.js';
import type { AlertDefinitionError } from '../../domain/alert-errors.js';
import type { AlertCheckPreview, CheckAlertInput } from '../dto/alert-dto.js';
import { windowEndingAt } from './alert-period.js';
import type { AlertQueryRunner } from './alert-query-runner.js';
import type { Clock } from './clock.js';

/** Runs a definition, saved or not, over the window that ends now: the "Check alert" of the alert page. Saves nothing. */
export class CheckAlert {
  constructor(
    private readonly runner: AlertQueryRunner,
    private readonly clock: Clock,
  ) {}

  async execute(input: CheckAlertInput): Promise<Either<AlertDefinitionError, AlertCheckPreview>> {
    const definition = validateAlertDefinition(input.definition);
    if (!definition.ok) return definition;

    const { query, threshold } = definition.value;
    const period = windowEndingAt(definition.value, this.clock.now());
    const [totals, series] = await Promise.all([
      this.runner.totals(input.projectId, query, period),
      this.runner.series(input.projectId, query, period),
    ]);
    const check = AlertCheck.of(threshold, query.calculation.operator, totals, period.to);

    return right({ from: period.from, to: period.to, triggered: check.triggered, groups: [...check.groups], series });
  }
}
