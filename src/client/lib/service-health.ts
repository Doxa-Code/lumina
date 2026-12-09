/**
 * How healthy a service (or the whole project) looks from its error rate.
 *
 * Premise: up to 1% of spans with an error is still "good", up to 5% is "degraded" and anything
 * above is "unhealthy". Every screen that colors an error rate (Overview, Services, Service Map)
 * reads the thresholds from here, so they never disagree.
 */
export type HealthTone = 'success' | 'warning' | 'destructive';

export interface Health {
  label: 'Healthy' | 'Good' | 'Degraded' | 'Unhealthy';
  tone: HealthTone;
}

const ATTENTION_THRESHOLD = 1;
const UNHEALTHY_THRESHOLD = 5;

interface ErrorCounts {
  errorCount: number;
  spanCount: number;
}

/** The share of spans that ended in an error, in percent. */
export function errorRateOf({ errorCount, spanCount }: ErrorCounts): number {
  return spanCount > 0 ? (errorCount / spanCount) * 100 : 0;
}

export function healthOf(errorRate: number): Health {
  if (errorRate === 0) return { label: 'Healthy', tone: 'success' };
  if (errorRate <= ATTENTION_THRESHOLD) return { label: 'Good', tone: 'success' };
  if (errorRate <= UNHEALTHY_THRESHOLD) return { label: 'Degraded', tone: 'warning' };
  return { label: 'Unhealthy', tone: 'destructive' };
}

/** Highest error rate first; the input is left as it was. */
export function rankByErrorRate<T extends ErrorCounts>(services: readonly T[]): T[] {
  return [...services].sort((a, b) => errorRateOf(b) - errorRateOf(a));
}

/** The services whose error rate is above what still counts as good, worst first. */
export function needsAttention<T extends ErrorCounts>(services: readonly T[]): T[] {
  return rankByErrorRate(services).filter((service) => errorRateOf(service) > ATTENTION_THRESHOLD);
}
