import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { type InvalidLogSearchPeriodError, logSearchPeriod } from '../../domain/log-search-period.js';
import type { LogFieldCount } from '../dto/log-search-dto.js';
import type { LogSearch } from './log-search.js';

/** Keys are read from the newest logs of the period. */
export const LOG_FIELDS_SAMPLE = 1000;
export const LOG_FIELDS_LIMIT = 100;

/** The attribute keys the logs of the period carry, most frequent first: what the search can filter by. */
export class ListLogFields {
  constructor(
    private readonly logs: LogSearch,
    private readonly clock: Clock,
  ) {}

  async execute(input: { projectId: string; from?: Date; to?: Date }): Promise<Either<InvalidLogSearchPeriodError, LogFieldCount[]>> {
    const period = logSearchPeriod(this.clock.now(), input.from, input.to);
    if (isLeft(period)) return period;
    return right(await this.logs.fields(input.projectId, period.value, LOG_FIELDS_SAMPLE, LOG_FIELDS_LIMIT));
  }
}
