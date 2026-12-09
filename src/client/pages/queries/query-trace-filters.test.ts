import { describe, expect, it } from 'vitest';
import { queryTraceFilters } from './query-trace-filters';

const NOW = new Date('2026-12-08T12:00:00.000Z');

describe('queryTraceFilters', () => {
  it('lists the traces of the query time range', () => {
    expect(queryTraceFilters({ timeRange: '1h', filters: [] }, NOW)).toEqual({
      list: { from: '2026-12-08T11:00:00.000Z' },
      ignored: [],
    });
    expect(queryTraceFilters({ timeRange: '7d', filters: [] }, NOW).list.from).toBe('2026-12-01T12:00:00.000Z');
  });

  it('falls back to the last 24 hours for a range it cannot read', () => {
    expect(queryTraceFilters({ timeRange: 'forever', filters: [] }, NOW).list.from).toBe('2026-12-07T12:00:00.000Z');
  });

  it('turns the filters the trace list understands into its parameters', () => {
    const { list, ignored } = queryTraceFilters(
      {
        timeRange: '24h',
        filters: [
          { field: 'serviceName', operator: '=', value: 'checkout-api' },
          { field: 'statusCode', operator: '=', value: 'ERROR' },
          { field: 'name', operator: 'contains', value: 'pokemon' },
        ],
      },
      NOW,
    );

    expect(list).toEqual({
      from: '2026-12-07T12:00:00.000Z',
      serviceName: 'checkout-api',
      statusCode: 'ERROR',
      search: 'pokemon',
    });
    expect(ignored).toEqual([]);
  });

  it('reports the filters the trace list cannot apply, instead of dropping them silently', () => {
    const { list, ignored } = queryTraceFilters(
      {
        timeRange: '24h',
        filters: [
          { field: 'durationMs', operator: '>', value: '500' },
          { field: 'serviceName', operator: '!=', value: 'auth' },
          { field: 'statusCode', operator: '=', value: 'BROKEN' },
          { field: 'serviceName', operator: '=', value: '' },
        ],
      },
      NOW,
    );

    expect(list).toEqual({ from: '2026-12-07T12:00:00.000Z' });
    expect(ignored).toEqual(['durationMs > 500', 'serviceName != auth', 'statusCode = BROKEN']);
  });
});
