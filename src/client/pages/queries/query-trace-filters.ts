import { statusOptions, type StatusCode } from '../../hooks/useTracesFilters';

interface QueryFilter {
  field: string;
  operator: string;
  value: string;
}

/** The parameters of the trace list (`traces.list`) a query can fill. */
export interface TraceListFilters {
  from: string;
  serviceName?: string;
  statusCode?: StatusCode;
  search?: string;
}

const UNIT_MS: Record<string, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 };
const DAY_MS = UNIT_MS.d;

function rangeStart(timeRange: string, now: Date): string {
  const match = timeRange.match(/^(\d+)(m|h|d)$/);
  const span = match ? Number(match[1]) * UNIT_MS[match[2]] : DAY_MS;
  return new Date(now.getTime() - span).toISOString();
}

const isStatus = (value: string): value is StatusCode => (statusOptions as readonly string[]).includes(value);

/**
 * The traces a query points at: its time range and the filters the trace list can apply
 * (service equal to, status equal to, name containing). Any other filter is returned in
 * `ignored`, so the screen can say it was left out.
 */
export function queryTraceFilters(
  query: { timeRange: string; filters: QueryFilter[] },
  now: Date = new Date(),
): { list: TraceListFilters; ignored: string[] } {
  const list: TraceListFilters = { from: rangeStart(query.timeRange, now) };
  const ignored: string[] = [];

  for (const { field, operator, value } of query.filters) {
    if (!value.trim()) continue;
    if (field === 'serviceName' && operator === '=') list.serviceName = value;
    else if (field === 'statusCode' && operator === '=' && isStatus(value)) list.statusCode = value;
    else if (field === 'name' && (operator === 'contains' || operator === '=')) list.search = value;
    else ignored.push(`${field} ${operator} ${value}`);
  }
  return { list, ignored };
}
