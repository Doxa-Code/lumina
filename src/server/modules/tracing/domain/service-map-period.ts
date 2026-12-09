import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** The longest period the service map offers; longer ones would join too many spans for one screen. */
export const MAX_SERVICE_MAP_DAYS = 7;

export class InvalidServiceMapPeriodError extends ValidationError<'SERVICE_MAP_PERIOD_INVALID'> {
  constructor() {
    super('SERVICE_MAP_PERIOD_INVALID', `A service map period starts before it ends and spans at most ${MAX_SERVICE_MAP_DAYS} days.`, {
      maxDays: MAX_SERVICE_MAP_DAYS,
    });
  }
}

/** The period whose spans the service map reads. */
export interface ServiceMapPeriod {
  from: Date;
  to: Date;
}

export function serviceMapPeriod(from: Date, to: Date): Either<InvalidServiceMapPeriodError, ServiceMapPeriod> {
  if (from >= to || to.getTime() - from.getTime() > MAX_SERVICE_MAP_DAYS * DAY_MS) return left(new InvalidServiceMapPeriodError());
  return right({ from, to });
}
