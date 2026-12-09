import { describe, expect, it } from 'vitest';
import { alertQueryOf, resultRowsOf, type SavedQueryConfig } from './saved-query.js';

const config = (changes: Partial<SavedQueryConfig> = {}): SavedQueryConfig => ({
  dataSource: 'traces',
  aggregation: 'count',
  aggregationField: '*',
  groupBy: [],
  filters: [],
  timeRange: '24h',
  limit: 100,
  ...changes,
});

describe('alertQueryOf', () => {
  it('counts the events of the data source, with its filters', () => {
    expect(alertQueryOf(config({ filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }] }))).toEqual({
      dataset: 'traces',
      filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }],
      calculation: { operator: 'count', field: null },
      groupBy: [],
    });
  });

  it('folds the field asked for, or else the number of the data source', () => {
    expect(alertQueryOf(config({ aggregation: 'p95', aggregationField: 'durationMs' })).calculation).toEqual({ operator: 'p95', field: 'durationMs' });
    expect(alertQueryOf(config({ aggregation: 'avg' })).calculation).toEqual({ operator: 'avg', field: 'durationMs' });
    expect(alertQueryOf(config({ dataSource: 'metrics', aggregation: 'max' })).calculation).toEqual({ operator: 'max', field: 'value' });
    expect(alertQueryOf(config({ dataSource: 'logs', aggregation: 'sum' })).calculation).toEqual({ operator: 'sum', field: 'severityNumber' });
  });

  it('reads the names of the builder: a metric name and type, and attributes written attributes.key', () => {
    const query = alertQueryOf(
      config({
        dataSource: 'metrics',
        groupBy: ['name', 'attributes.host'],
        filters: [
          { field: 'type', operator: '=', value: 'gauge' },
          { field: 'resourceAttributes.region', operator: '=', value: 'sa-east-1' },
        ],
      }),
    );
    expect(query.groupBy).toEqual(['metricName', '@host']);
    expect(query.filters.map((filter) => filter.field)).toEqual(['metricType', '@region']);
  });
});

describe('resultRowsOf', () => {
  it('names the group by the fields it was grouped by, up to the limit', () => {
    const totals = [
      { group: 'shop / GET /', value: 3 },
      { group: 'payments / charge', value: 1 },
    ];
    expect(resultRowsOf(config({ groupBy: ['serviceName', 'name'], limit: 1 }), totals)).toEqual([{ 'serviceName / name': 'shop / GET /', value: 3 }]);
    expect(resultRowsOf(config(), [{ group: '', value: 4 }])).toEqual([{ value: 4 }]);
  });
});
