import {
  ATTRIBUTE_PREFIX,
  isAttributeField,
  type AlertDataset,
  type AlertQueryDefinition,
  type CalculationOperator,
  type FilterOperator,
  type QueryFilter,
} from '../../../../../shared/alert-definition.js';
import { type Fragment, join, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import type { QueryPeriod } from '../../application/usecases/alert-query-runner.js';

/** How a field of a dataset is read: as text (NULL when the event has none), and as a number when it holds one. */
interface FieldReading {
  text: Fragment;
  number: Fragment | null;
}

interface DatasetSource {
  table: string;
  time: string;
  columns: Readonly<Record<string, FieldReading>>;
}

/** Text that reads as a number: an optional sign, digits with an optional fraction, an optional exponent. */
const NUMBER_PATTERN = '^ *-?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)? *$';

/** The number a text holds, or NULL when it holds none, so a stray value never breaks the query. */
const numberOfText = (text: Fragment): Fragment =>
  sql`if(match(${text}, ${raw(`'${NUMBER_PATTERN}'`)}), toFloat64OrNull(trimBoth(${text})), NULL)`;

/** A text column: ClickHouse keeps an absent text as '', read here as NULL like a missing field. */
const textColumn = (column: string): FieldReading => ({ text: raw(`nullIf(${column}, '')`), number: null });
const numberColumn = (column: string): FieldReading => ({ text: raw(`toString(${column})`), number: raw(column) });

const SOURCES: Readonly<Record<AlertDataset, DatasetSource>> = {
  traces: {
    table: 'spans',
    time: 'start_time',
    columns: {
      serviceName: textColumn('service_name'),
      name: textColumn('name'),
      kind: textColumn('kind'),
      statusCode: textColumn('status_code'),
      traceId: textColumn('trace_id'),
      durationMs: numberColumn('duration_ms'),
    },
  },
  logs: {
    table: 'logs',
    time: 'timestamp',
    columns: {
      serviceName: textColumn('service_name'),
      severityText: textColumn('severity_text'),
      body: textColumn('body'),
      traceId: textColumn('trace_id'),
      severityNumber: { text: raw('toString(severity_number)'), number: raw('toFloat64(severity_number)') },
    },
  },
  metrics: {
    table: 'metrics',
    time: 'timestamp',
    columns: {
      serviceName: textColumn('service_name'),
      metricName: textColumn('metric_name'),
      metricType: textColumn('metric_type'),
      value: numberColumn('value'),
    },
  },
};

const sourceOf = (query: AlertQueryDefinition): DatasetSource => SOURCES[query.dataset];

export const tableOf = (query: AlertQueryDefinition): Fragment => raw(sourceOf(query).table);

/** How a field of the query is read. The domain only lets through fields of the dataset and attributes. */
function readingOf(source: DatasetSource, field: string): FieldReading {
  const column = source.columns[field];
  if (column) return column;
  if (!isAttributeField(field)) return { text: raw('CAST(NULL, \'Nullable(String)\')'), number: null };
  const key = field.slice(ATTRIBUTE_PREFIX.length);
  // `attribute_values` holds the attributes of the event over those of its resource.
  const text = sql`if(mapContains(attribute_values, ${param.string(key)}), attribute_values[${param.string(key)}], NULL)`;
  return { text, number: numberOfText(text) };
}

const numberOf = (source: DatasetSource, field: string): Fragment => readingOf(source, field).number ?? raw('CAST(NULL, \'Nullable(Float64)\')');

/** `percentile_cont`: the quantile interpolated between the two closest values. */
const PERCENTILES: Partial<Record<CalculationOperator, string>> = { p50: '0.5', p95: '0.95', p99: '0.99' };

/** The calculation of the query over the events of a group, as a number (NULL when no event has the field). */
export function calculationOf(query: AlertQueryDefinition): Fragment {
  const { operator, field } = query.calculation;
  if (operator === 'count' || !field) return raw('toFloat64(count())');

  const value = numberOf(sourceOf(query), field);
  const percentile = PERCENTILES[operator];
  if (percentile) return sql`${raw(`quantileExactInclusive(${percentile})`)}(${value})`;
  return sql`${raw(operator)}(${value})`;
}

const MISSING_VALUE = "'(none)'";

/** The group of an event: the values of the grouping fields, joined; every event is in one group without grouping. */
export function groupKeyOf(query: AlertQueryDefinition): Fragment {
  if (query.groupBy.length === 0) return raw("''");
  const source = sourceOf(query);
  const parts = query.groupBy.map((field) => sql`coalesce(${readingOf(source, field).text}, ${raw(MISSING_VALUE)})`);
  return sql`concatWithSeparator(' / ', ${join(parts, ', ')})`;
}

const NUMERIC_VALUE = /^-?\d+(\.\d+)?$/;
const COMPARISONS: Partial<Record<FilterOperator, string>> = { '>': '>', '>=': '>=', '<': '<', '<=': '<=' };

/** The value of a pattern match, with the wildcards of LIKE taken literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (character) => `\\${character}`);

function conditionOf(source: DatasetSource, filter: QueryFilter): Fragment {
  const reading = readingOf(source, filter.field);
  const { value, operator } = filter;
  const escaped = escapeLike(value);

  const comparison = COMPARISONS[operator];
  if (comparison) {
    if (NUMERIC_VALUE.test(value.trim())) {
      return sql`(${reading.number ?? numberOfText(reading.text)} ${raw(comparison)} ${param.float(Number(value))})`;
    }
    return sql`(${reading.text} ${raw(comparison)} ${param.string(value)})`;
  }

  switch (operator) {
    case '=':
      return sql`(${reading.text} = ${param.string(value)})`;
    case '!=':
      return sql`(ifNull(${reading.text} != ${param.string(value)}, 1))`;
    case 'contains':
      return sql`(${reading.text} ILIKE ${param.string(`%${escaped}%`)})`;
    case 'not_contains':
      return sql`(ifNull(${reading.text}, '') NOT ILIKE ${param.string(`%${escaped}%`)})`;
    case 'starts_with':
      return sql`(${reading.text} ILIKE ${param.string(`${escaped}%`)})`;
    default:
      return sql`(${reading.text} ILIKE ${param.string(`%${escaped}`)})`;
  }
}

/** The events of the project inside the period that pass every filter of the query. */
export function conditionsOf(query: AlertQueryDefinition, projectId: string, period: QueryPeriod): Fragment {
  const source = sourceOf(query);
  const time = raw(source.time);
  return join(
    [
      sql`project_id = ${param.uuid(projectId)}`,
      sql`${time} >= ${param.time(period.from)}`,
      sql`${time} < ${param.time(period.to)}`,
      ...query.filters.map((filter) => conditionOf(source, filter)),
    ],
    ' AND ',
  );
}

/** The series of a window is cut in about sixty slices of whole minutes. */
const SERIES_SLICES = 60;

export function seriesStepSeconds(windowMinutes: number): number {
  return Math.max(1, Math.ceil(windowMinutes / SERIES_SLICES)) * 60;
}

/** The start of the slice of the series the event falls in. */
export function sliceOf(query: AlertQueryDefinition, stepSeconds: number): Fragment {
  const step = String(Math.trunc(stepSeconds));
  return raw(`toDateTime64(intDiv(toUnixTimestamp(${sourceOf(query).time}), ${step}) * ${step}, 3, 'UTC')`);
}
