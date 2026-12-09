const DAY_MS = 24 * 60 * 60 * 1000;

/** The period the summaries of services and endpoints read. Without one they would read every span ever kept. */
export interface SummaryPeriod {
  from: Date;
  to: Date;
}

/** By default the 24 hours before the end, which is now when not given. */
export function summaryPeriod(now: Date, from?: Date, to?: Date): SummaryPeriod {
  const end = to ?? now;
  return { from: from ?? new Date(end.getTime() - DAY_MS), to: end };
}
