export type OverallStatus = 'operational' | 'degraded' | 'outage';

/**
 * What the top of a status page says: an outage when a shown monitor is down or an open incident is an outage,
 * degraded with an open degraded incident, operational otherwise.
 */
export function overallStatusOf(componentStates: ReadonlyArray<'pending' | 'up' | 'down'>, openIncidentImpacts: ReadonlyArray<'degraded' | 'outage'>): OverallStatus {
  if (componentStates.includes('down') || openIncidentImpacts.includes('outage')) return 'outage';
  if (openIncidentImpacts.includes('degraded')) return 'degraded';
  return 'operational';
}
