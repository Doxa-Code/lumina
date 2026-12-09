import type { AlertDefinition } from '../../../../../shared/alert-definition.js';
import type { QueryPeriod } from './alert-query-runner.js';

/** The window of the alert that ends at `now`. */
export function windowEndingAt(definition: AlertDefinition, now: Date): QueryPeriod {
  return { from: new Date(now.getTime() - definition.windowMinutes * 60_000), to: now };
}
