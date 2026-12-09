import { createSerializer, parseAsString } from 'nuqs';
import { ATTRIBUTE_PREFIX, isAttributeField, type AlertQueryDefinition, type QueryFilter } from '../../../shared/alert-definition';
import { logsFiltersParsers } from '../../hooks/useLogsFilters';
import { serializeTracesFilters, statusOptions, type StatusCode } from '../../hooks/useTracesFilters';

/** A point of a query widget: the slice of time it covers and the group it belongs to. */
export interface ChartPoint {
  from: Date;
  to: Date;
  /** The values of the grouping fields, joined by " / "; empty when the query groups by nothing. */
  group: string;
}

/** Where the point leads, and the conditions of the query that page cannot apply. */
export interface DrillDown {
  path: string;
  ignored: string[];
}

/** The value the query writes for events that do not have a grouping field. */
const MISSING_GROUP_VALUE = '(none)';
const GROUP_SEPARATOR = ' / ';

const serializeLogs = createSerializer({ ...logsFiltersParsers, from: parseAsString, to: parseAsString });

const isStatus = (value: string): value is StatusCode => (statusOptions as readonly string[]).includes(value);
const textOf = (filter: QueryFilter) => `${filter.field} ${filter.operator} ${filter.value}`;

/** The conditions the point stands for: the filters of the query and, for a grouped query, the value of each grouping field. */
function conditionsOf(query: AlertQueryDefinition, group: string): { conditions: QueryFilter[]; ignored: string[] } {
  if (query.groupBy.length === 0) return { conditions: query.filters, ignored: [] };
  const values = group.split(GROUP_SEPARATOR);
  // A value that holds the separator itself cannot be told apart: the group is left out rather than guessed.
  if (values.length !== query.groupBy.length) return { conditions: query.filters, ignored: [`group ${group}`] };
  const grouped = query.groupBy.flatMap((field, index) =>
    values[index] === MISSING_GROUP_VALUE ? [] : [{ field, operator: '=' as const, value: values[index] }],
  );
  return { conditions: [...query.filters, ...grouped], ignored: [] };
}

const attributeOf = (filter: QueryFilter) =>
  isAttributeField(filter.field) && filter.operator === '=' ? `${filter.field.slice(ATTRIBUTE_PREFIX.length)}=${filter.value}` : null;

function tracesOf(conditions: QueryFilter[], point: ChartPoint, ignored: string[]): DrillDown {
  const filters = { serviceName: null as string | null, status: null as StatusCode | null, search: '', attr: [] as string[] };
  for (const filter of conditions) {
    const attribute = attributeOf(filter);
    if (attribute) filters.attr.push(attribute);
    else if (filter.field === 'serviceName' && filter.operator === '=' && !filters.serviceName) filters.serviceName = filter.value;
    else if (filter.field === 'statusCode' && filter.operator === '=' && isStatus(filter.value)) filters.status = filter.value;
    else if (filter.field === 'name' && (filter.operator === '=' || filter.operator === 'contains') && !filters.search) filters.search = filter.value;
    else ignored.push(textOf(filter));
  }
  const path = `/traces${serializeTracesFilters({ ...filters, from: point.from.toISOString(), to: point.to.toISOString() })}`;
  return { path, ignored };
}

function logsOf(conditions: QueryFilter[], point: ChartPoint, ignored: string[]): DrillDown {
  const filters = { serviceName: null as string | null, severity: null as number | null, search: '', attr: [] as string[] };
  for (const filter of conditions) {
    const attribute = attributeOf(filter);
    const level = Number(filter.value);
    if (attribute) filters.attr.push(attribute);
    else if (filter.field === 'serviceName' && filter.operator === '=' && !filters.serviceName) filters.serviceName = filter.value;
    else if (filter.field === 'severityNumber' && filter.operator === '>=' && Number.isInteger(level)) filters.severity = level;
    else if (filter.field === 'body' && (filter.operator === '=' || filter.operator === 'contains') && !filters.search) filters.search = filter.value;
    else ignored.push(textOf(filter));
  }
  const path = `/logs${serializeLogs({ ...filters, from: point.from.toISOString(), to: point.to.toISOString() })}`;
  return { path, ignored };
}

/**
 * The time a point of the series covers: from it to the next point. The series leaves out the slices with no
 * events, so the time up to the next point holds the same events as the slice of the point.
 */
export function sliceOf(times: readonly Date[], index: number, end: Date): { from: Date; to: Date } {
  return { from: times[index], to: times[index + 1] ?? end };
}

/** The traces or logs behind a point of a query widget; a query of metrics has nothing to open. */
export function drillDownOf(query: AlertQueryDefinition, point: ChartPoint): DrillDown | null {
  const { conditions, ignored } = conditionsOf(query, point.group);
  if (query.dataset === 'traces') return tracesOf(conditions, point, ignored);
  if (query.dataset === 'logs') return logsOf(conditions, point, ignored);
  return null;
}
