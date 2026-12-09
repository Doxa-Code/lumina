import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { fillHistogram } from '../../domain/log-histogram.js';
import { histogramBucketSeconds } from '../../domain/log-search-period.js';
import type { LogHistogramOutput, LogSearchInput } from '../dto/log-search-dto.js';
import type { LogSearch } from './log-search.js';
import { type LogSearchError, searchOf } from './search-logs.js';

/** How many logs of the search fall in each bucket of the period, with errors and warnings apart. */
export class GetLogHistogram {
  constructor(
    private readonly logs: LogSearch,
    private readonly clock: Clock,
  ) {}

  async execute(input: LogSearchInput): Promise<Either<LogSearchError, LogHistogramOutput>> {
    const search = searchOf(input, this.clock.now());
    if (isLeft(search)) return search;
    const { query, period } = search.value;

    const bucketSeconds = histogramBucketSeconds(period);
    const counted = await this.logs.histogram(input.projectId, query, period, bucketSeconds);
    if (isLeft(counted)) return counted;
    return right({ from: period.from, to: period.to, bucketSeconds, buckets: fillHistogram(period, bucketSeconds, counted.value) });
  }
}
