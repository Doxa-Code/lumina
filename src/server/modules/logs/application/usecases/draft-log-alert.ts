import type { QueryFilter } from '../../../../../shared/alert-definition.js';
import { type Either, map } from '../../../../../shared/either.js';
import { alertFiltersOf } from '../../domain/log-alert-filters.js';
import { type InvalidLogQueryError, LogQuery } from '../../domain/log-query.js';

/** The filters of a logs alert that counts what a search finds: the "Create alert" of the logs page. */
export class DraftLogAlert {
  execute(input: { query: string }): Either<InvalidLogQueryError, { filters: QueryFilter[]; untranslated: string[] }> {
    return map(LogQuery.parse(input.query), alertFiltersOf);
  }
}
