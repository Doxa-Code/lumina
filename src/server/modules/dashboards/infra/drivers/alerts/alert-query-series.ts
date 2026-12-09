import type { AlertQueryDefinition } from '../../../../../../shared/alert-definition.js';
import type { AlertQueryRunner } from '../../../../alerts/application/usecases/alert-query-runner.js';
import type { SeriesPoint } from '../../../application/dto/dashboard-dto.js';
import type { Period, QuerySeries } from '../../../application/usecases/widget-telemetry.js';

/** A query widget reads its series the way an alert does, so a widget turned into an alert shows the same numbers. */
export class AlertQuerySeries implements QuerySeries {
  constructor(private readonly runner: AlertQueryRunner) {}

  series(projectId: string, query: AlertQueryDefinition, period: Period): Promise<SeriesPoint[]> {
    return this.runner.series(projectId, query, period);
  }
}
