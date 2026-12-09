import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import type { GroupValue } from '../../domain/alert-check.js';

export interface QueryPeriod {
  from: Date;
  to: Date;
}

/** The value of each group in one slice of the period, keyed by group. */
export interface SeriesPoint {
  time: Date;
  values: Record<string, number>;
}

/** Runs the query of an alert on the telemetry of a project. */
export interface AlertQueryRunner {
  /** The calculation of each group over the whole period, the largest groups first. */
  totals(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<GroupValue[]>;
  /** The calculation of the largest groups in each slice of the period, oldest slice first. */
  series(projectId: string, query: AlertQueryDefinition, period: QueryPeriod): Promise<SeriesPoint[]>;
}
