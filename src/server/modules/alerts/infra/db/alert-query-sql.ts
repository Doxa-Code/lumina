import { gte, lt, sql, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { logs, metrics, spans } from '../../../../../infrastructure/database/schema/telemetry.js';
import {
  ATTRIBUTE_PREFIX,
  isAttributeField,
  type AlertDataset,
  type AlertQueryDefinition,
  type CalculationOperator,
  type FilterOperator,
  type QueryFilter,
} from '../../../../../shared/alert-definition.js';
import type { QueryPeriod } from '../../application/usecases/alert-query-runner.js';

/** How a column of a dataset is read: as text, and as a number when it holds one. */
interface ColumnReading {
  text: SQL;
  number: SQL | null;
}

interface DatasetSource {
  table: PgTable;
  projectId: PgColumn;
  time: PgColumn;
  attributes: PgColumn;
  resourceAttributes: PgColumn;
  columns: Readonly<Record<string, ColumnReading>>;
}

/** Text that reads as a number: an optional sign, digits with an optional fraction, an optional exponent. */
const NUMBER_PATTERN = '^ *-?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)? *$';

const asText = (column: PgColumn | SQL) => sql`${column}::text`;
/** The number a text holds, or null when it holds none, so a stray value never breaks the query. */
const numberOfText = (text: SQL) => sql`case when ${text} ~ ${sql.raw(`'${NUMBER_PATTERN}'`)} then ${text}::double precision end`;

const textColumn = (column: PgColumn): ColumnReading => ({ text: asText(column), number: null });

const SOURCES: Readonly<Record<AlertDataset, DatasetSource>> = {
  traces: {
    table: spans,
    projectId: spans.projectId,
    time: spans.startTime,
    attributes: spans.attributes,
    resourceAttributes: spans.resourceAttributes,
    columns: {
      serviceName: textColumn(spans.serviceName),
      name: textColumn(spans.name),
      kind: textColumn(spans.kind),
      statusCode: textColumn(spans.statusCode),
      traceId: textColumn(spans.traceId),
      durationMs: { text: asText(spans.durationMs), number: sql`${spans.durationMs}` },
    },
  },
  logs: {
    table: logs,
    projectId: logs.projectId,
    time: logs.timestamp,
    attributes: logs.attributes,
    resourceAttributes: logs.resourceAttributes,
    columns: {
      serviceName: textColumn(logs.serviceName),
      severityText: textColumn(logs.severityText),
      body: textColumn(logs.body),
      traceId: textColumn(logs.traceId),
      severityNumber: { text: asText(logs.severityNumber), number: numberOfText(asText(logs.severityNumber)) },
    },
  },
  metrics: {
    table: metrics,
    projectId: metrics.projectId,
    time: metrics.timestamp,
    attributes: metrics.attributes,
    resourceAttributes: metrics.resourceAttributes,
    columns: {
      serviceName: textColumn(metrics.serviceName),
      metricName: textColumn(metrics.metricName),
      metricType: textColumn(metrics.metricType),
      value: {
        text: sql`coalesce(${metrics.valueDouble}, ${metrics.valueInt}::double precision)::text`,
        number: sql`coalesce(${metrics.valueDouble}, ${metrics.valueInt}::double precision)`,
      },
    },
  },
};

export const sourceOf = (query: AlertQueryDefinition): DatasetSource => SOURCES[query.dataset];

/** How a field of the query is read. The domain only lets through fields of the dataset and attributes. */
function readingOf(source: DatasetSource, field: string): ColumnReading {
  const column = source.columns[field];
  if (column) return column;
  if (!isAttributeField(field)) return { text: sql`null::text`, number: null };
  const key = field.slice(ATTRIBUTE_PREFIX.length);
  const text = sql`coalesce(${source.attributes} ->> ${key}, ${source.resourceAttributes} ->> ${key})`;
  return { text, number: numberOfText(text) };
}

const numberOf = (source: DatasetSource, field: string) => readingOf(source, field).number ?? sql`null::double precision`;

const PERCENTILES: Partial<Record<CalculationOperator, string>> = { p50: '0.5', p95: '0.95', p99: '0.99' };

/** The calculation of the query over the events of a group, as a number (null when no event has the field). */
export function calculationOf(query: AlertQueryDefinition): SQL<number | null> {
  const { operator, field } = query.calculation;
  if (operator === 'count' || !field) return sql<number>`count(*)::double precision`;

  const value = numberOf(sourceOf(query), field);
  const percentile = PERCENTILES[operator];
  if (percentile) return sql<number | null>`percentile_cont(${sql.raw(percentile)}) within group (order by ${value})`;
  return sql<number | null>`${sql.raw(operator)}(${value})`;
}

const MISSING_VALUE = "'(none)'";

/** The group of an event: the values of the grouping fields, joined; every event is in one group without grouping. */
export function groupKeyOf(query: AlertQueryDefinition): SQL<string> {
  if (query.groupBy.length === 0) return sql<string>`''`;
  const source = sourceOf(query);
  const parts = query.groupBy.map((field) => sql`coalesce(${readingOf(source, field).text}, ${sql.raw(MISSING_VALUE)})`);
  return sql<string>`concat_ws(' / ', ${sql.join(parts, sql`, `)})`;
}

const NUMERIC_VALUE = /^-?\d+(\.\d+)?$/;
const COMPARISONS: Partial<Record<FilterOperator, string>> = { '>': '>', '>=': '>=', '<': '<', '<=': '<=' };

/** The value of a pattern match, with the wildcards of LIKE taken literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (character) => `\\${character}`);
const ilike = (text: SQL, pattern: string) => sql`${text} ilike ${pattern} escape '\\'`;

function conditionOf(source: DatasetSource, filter: QueryFilter): SQL {
  const reading = readingOf(source, filter.field);
  const { value, operator } = filter;
  const escaped = escapeLike(value);

  const comparison = COMPARISONS[operator];
  if (comparison) {
    if (NUMERIC_VALUE.test(value.trim())) {
      return sql`${reading.number ?? numberOfText(reading.text)} ${sql.raw(comparison)} ${Number(value)}`;
    }
    return sql`${reading.text} ${sql.raw(comparison)} ${value}`;
  }

  switch (operator) {
    case '=':
      return sql`${reading.text} = ${value}`;
    case '!=':
      return sql`${reading.text} is distinct from ${value}`;
    case 'contains':
      return ilike(reading.text, `%${escaped}%`);
    case 'not_contains':
      return sql`coalesce(${reading.text}, '') not ilike ${`%${escaped}%`} escape '\\'`;
    case 'starts_with':
      return ilike(reading.text, `${escaped}%`);
    default:
      return ilike(reading.text, `%${escaped}`);
  }
}

/** The events of the project inside the period that pass every filter of the query. */
export function conditionsOf(query: AlertQueryDefinition, projectId: string, period: QueryPeriod): SQL[] {
  const source = sourceOf(query);
  return [
    sql`${source.projectId} = ${projectId}`,
    // Through the column, so the driver gets the dates as timestamps.
    gte(source.time, period.from),
    lt(source.time, period.to),
    ...query.filters.map((filter) => conditionOf(source, filter)),
  ];
}

/** The series of a window is cut in about sixty slices of whole minutes. */
const SERIES_SLICES = 60;

export function seriesStepSeconds(windowMinutes: number): number {
  return Math.max(1, Math.ceil(windowMinutes / SERIES_SLICES)) * 60;
}

/** The start of the slice of the series the event falls in. */
export function sliceOf(query: AlertQueryDefinition, stepSeconds: number): SQL<Date> {
  const step = sql.raw(String(stepSeconds));
  return sql<Date>`to_timestamp(floor(extract(epoch from ${sourceOf(query).time}) / ${step}) * ${step})`;
}
