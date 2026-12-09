/** The periods a timeline offers, in days; the server takes at most 31. */
export const TIMELINE_PERIOD_OPTIONS = [
  { days: 1, label: '24 hours' },
  { days: 7, label: '7 days' },
  { days: 31, label: '31 days' },
] as const;

export const DEFAULT_TIMELINE_PERIOD_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The period that ends now and spans the given days. */
export function timelinePeriodOf(days: number, now: Date): { from: Date; to: Date } {
  return { from: new Date(now.getTime() - days * DAY_MS), to: now };
}
