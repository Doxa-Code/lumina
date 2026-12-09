import { describe, expect, it } from 'vitest';
import { queryChartOf, newQueryWidgetConfig, queryOf } from './widget-query-form';

describe('newQueryWidgetConfig', () => {
  it('starts counting the traces, drawn as a line', () => {
    expect(newQueryWidgetConfig()).toEqual({
      query: { dataset: 'traces', filters: [], calculation: { operator: 'count', field: null }, groupBy: [] },
      chart: 'line',
    });
  });
});

describe('queryOf and queryChartOf', () => {
  it('read what a widget holds, or the start of a new query widget when it holds nothing', () => {
    const config = { ...newQueryWidgetConfig(), chart: 'bar' as const };

    expect(queryOf(config)).toBe(config.query);
    expect(queryChartOf(config)).toBe('bar');
    expect(queryOf({})).toEqual(newQueryWidgetConfig().query);
    expect(queryChartOf({})).toBe('line');
  });
});
