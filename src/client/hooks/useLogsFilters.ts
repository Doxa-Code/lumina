import { parseAsArrayOf, parseAsString, parseAsBoolean, parseAsInteger, useQueryStates, createSerializer } from 'nuqs';
import { DEFAULT_LOG_TIME_RANGE } from '../lib/log-time-range';

export const PAGE_SIZE = 100;

/**
 * The logs page in the address, so a link opens the same search. `search` is the search bar text; `range` a
 * period back from now, unless the link has `from` (and `to`), ISO 8601. `serviceName`, `severity` (lowest
 * severity number) and `attr` (key=value) come from links of other screens and become clauses of the search.
 */
export const logsFiltersParsers = {
  search: parseAsString.withDefault(''),
  range: parseAsString.withDefault(DEFAULT_LOG_TIME_RANGE),
  from: parseAsString,
  to: parseAsString,
  serviceName: parseAsString,
  severity: parseAsInteger,
  attr: parseAsArrayOf(parseAsString).withDefault([]),
  live: parseAsBoolean.withDefault(false),
};

export function useLogsFilters() {
  return useQueryStates(logsFiltersParsers, {
    history: 'push',
  });
}

export const serializeLogsFilters = createSerializer(logsFiltersParsers);
