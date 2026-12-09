import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A timeline without a period covers the last week. */
export const DEFAULT_TIMELINE_DAYS = 7;
/** Longer periods would read too much telemetry for one screen. */
export const MAX_TIMELINE_DAYS = 31;

export class InvalidTimelinePeriodError extends ValidationError<'TIMELINE_PERIOD_INVALID'> {
  constructor() {
    super('TIMELINE_PERIOD_INVALID', `A timeline period starts before it ends and spans at most ${MAX_TIMELINE_DAYS} days.`, {
      maxDays: MAX_TIMELINE_DAYS,
    });
  }
}

export interface TimelinePeriod {
  from: Date;
  to: Date;
}

export function timelinePeriod(now: Date, from?: Date, to?: Date): Either<InvalidTimelinePeriodError, TimelinePeriod> {
  const end = to ?? now;
  const start = from ?? new Date(end.getTime() - DEFAULT_TIMELINE_DAYS * DAY_MS);
  if (start >= end || end.getTime() - start.getTime() > MAX_TIMELINE_DAYS * DAY_MS) return left(new InvalidTimelinePeriodError());
  return right({ from: start, to: end });
}
