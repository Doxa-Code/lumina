import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

const HOUR_MS = 60 * 60 * 1000;
/** Longer periods would read too many logs for one screen. */
export const MAX_LOG_SEARCH_DAYS = 31;
/** The histogram has at most this many bars, plus one when the period does not start on a bucket boundary. */
export const MAX_HISTOGRAM_BUCKETS = 60;

/** Bucket sizes, in seconds, that read well on a time axis. */
const BUCKET_STEPS = [10, 30, 60, 5 * 60, 15 * 60, 30 * 60, 60 * 60, 3 * 60 * 60, 6 * 60 * 60, 12 * 60 * 60, 24 * 60 * 60];

export class InvalidLogSearchPeriodError extends ValidationError<'LOG_SEARCH_PERIOD_INVALID'> {
  constructor() {
    super('LOG_SEARCH_PERIOD_INVALID', `A log search period starts before it ends and spans at most ${MAX_LOG_SEARCH_DAYS} days.`, {
      maxDays: MAX_LOG_SEARCH_DAYS,
    });
  }
}

export interface LogSearchPeriod {
  from: Date;
  to: Date;
}

/** The interval a log search reads: by default the hour before the end, which is now when not given. */
export function logSearchPeriod(now: Date, from?: Date, to?: Date): Either<InvalidLogSearchPeriodError, LogSearchPeriod> {
  const end = to ?? now;
  const start = from ?? new Date(end.getTime() - HOUR_MS);
  if (start >= end || end.getTime() - start.getTime() > MAX_LOG_SEARCH_DAYS * 24 * HOUR_MS) {
    return left(new InvalidLogSearchPeriodError());
  }
  return right({ from: start, to: end });
}

/** The width of each bar of the log histogram: the smallest step that keeps it at 60 bars or fewer. */
export function histogramBucketSeconds(period: LogSearchPeriod): number {
  const seconds = (period.to.getTime() - period.from.getTime()) / 1000;
  return BUCKET_STEPS.find((step) => seconds / step <= MAX_HISTOGRAM_BUCKETS) ?? BUCKET_STEPS[BUCKET_STEPS.length - 1];
}
