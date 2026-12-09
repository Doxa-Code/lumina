import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { type InvalidLogQueryError, LogQuery } from '../../domain/log-query.js';
import { type InvalidLogSearchPeriodError, type LogSearchPeriod, logSearchPeriod } from '../../domain/log-search-period.js';
import type { LogSearchInput, SearchLogsInput, SearchLogsOutput } from '../dto/log-search-dto.js';
import type { LogReadError, LogSearch } from './log-search.js';

export type LogSearchError = InvalidLogQueryError | InvalidLogSearchPeriodError | LogReadError;

/** The query and the period of a search, validated. */
export function searchOf(input: LogSearchInput, now: Date): Either<LogSearchError, { query: LogQuery; period: LogSearchPeriod }> {
  const query = LogQuery.parse(input.query);
  if (isLeft(query)) return query;
  const period = logSearchPeriod(now, input.from, input.to);
  if (isLeft(period)) return period;
  return right({ query: query.value, period: period.value });
}

/** The logs that match the search bar, newest first, one page at a time. */
export class SearchLogs {
  constructor(
    private readonly logs: LogSearch,
    private readonly clock: Clock,
  ) {}

  async execute(input: SearchLogsInput): Promise<Either<LogSearchError, SearchLogsOutput>> {
    const search = searchOf(input, this.clock.now());
    if (isLeft(search)) return search;
    const { query, period } = search.value;

    // One more than the page tells whether there is a next one.
    const found = await this.logs.find(input.projectId, query, period, { limit: input.limit + 1, before: input.before });
    if (isLeft(found)) return found;

    const page = found.value.slice(0, input.limit);
    const last = page[page.length - 1];
    return right({
      from: period.from,
      to: period.to,
      logs: page,
      nextCursor: found.value.length > input.limit && last ? { timestamp: last.timestamp, id: last.id } : null,
    });
  }
}
