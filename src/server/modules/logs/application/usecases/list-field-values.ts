import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { LogQuery } from '../../domain/log-query.js';
import type { FieldValuesInput, FieldValuesOutput } from '../dto/log-search-dto.js';
import type { LogSearch } from './log-search.js';
import { type LogSearchError, searchOf } from './search-logs.js';

/** Values are counted over the newest logs of the search: enough to show what is frequent, fast on any volume. */
export const FIELD_VALUES_SAMPLE = 5000;
export const FIELD_VALUES_LIMIT = 10;

/** The most frequent values of one field among the logs of the search: the fields panel. */
export class ListFieldValues {
  constructor(
    private readonly logs: LogSearch,
    private readonly clock: Clock,
  ) {}

  async execute(input: FieldValuesInput): Promise<Either<LogSearchError, FieldValuesOutput>> {
    const field = LogQuery.field(input.field);
    if (isLeft(field)) return field;
    const search = searchOf(input, this.clock.now());
    if (isLeft(search)) return search;

    const counted = await this.logs.fieldValues(input.projectId, search.value.query, search.value.period, field.value, FIELD_VALUES_SAMPLE, FIELD_VALUES_LIMIT);
    if (isLeft(counted)) return counted;
    return right({ field: input.field.trim(), ...counted.value });
  }
}
