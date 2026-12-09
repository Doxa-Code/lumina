import { createSerializer, parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { ERROR_GROUP_SORTS, ERROR_GROUP_STATUSES } from '../../../shared/error-groups';

/** The tab, filters, order and page of the errors screen, kept in the URL. */
export const errorListSearchParams = {
  status: parseAsStringLiteral(ERROR_GROUP_STATUSES).withDefault('active'),
  service: parseAsString,
  search: parseAsString.withDefault(''),
  sort: parseAsStringLiteral(ERROR_GROUP_SORTS).withDefault('last-seen'),
  page: parseAsInteger.withDefault(1),
};

export function useErrorListSearchParams() {
  return useQueryStates(errorListSearchParams, { history: 'replace' });
}

export const serializeErrorListSearchParams = createSerializer(errorListSearchParams);
