import type { ServiceCallTally } from '../../domain/service-dependency.js';
import type { ServiceMapPeriod } from '../../domain/service-map-period.js';

/** The calls between services, counted from the parent and child spans of a project. */
export interface ServiceCalls {
  /** One tally per caller and callee service, for the spans that started in the period. */
  tallies(projectId: string, period: ServiceMapPeriod): Promise<ServiceCallTally[]>;
}
