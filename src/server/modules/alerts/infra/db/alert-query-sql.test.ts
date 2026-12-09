import { describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { compile, type Fragment } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { calculationOf, conditionsOf, groupKeyOf, seriesStepSeconds, sliceOf, tableOf } from './alert-query-sql.js';

const render = (fragment: Fragment) => compile(fragment);

const query = (changes: Partial<AlertQueryDefinition> = {}): AlertQueryDefinition => ({
  dataset: 'traces',
  filters: [],
  calculation: { operator: 'count', field: null },
  groupBy: [],
  ...changes,
});

const period = { from: new Date('2026-12-08T12:46:00.000Z'), to: new Date('2026-12-08T13:46:00.000Z') };

describe('tableOf', () => {
  it('reads each dataset from its table', () => {
    expect(['traces', 'logs', 'metrics'].map((dataset) => render(tableOf(query({ dataset: dataset as AlertQueryDefinition['dataset'] }))).query)).toEqual([
      'spans',
      'logs',
      'metrics',
    ]);
  });
});

describe('calculationOf', () => {
  it('counts the events', () => {
    expect(render(calculationOf(query())).query).toBe('toFloat64(count())');
  });

  it('folds a numeric column', () => {
    expect(render(calculationOf(query({ calculation: { operator: 'max', field: 'durationMs' } }))).query).toBe('max(duration_ms)');
  });

  it('takes an interpolated percentile of the value of a metric', () => {
    expect(render(calculationOf(query({ dataset: 'metrics', calculation: { operator: 'p95', field: 'value' } }))).query).toBe(
      'quantileExactInclusive(0.95)(value)',
    );
  });

  it('reads an attribute as a number only when it holds one, from the event or its resource', () => {
    const { query: text, params } = render(calculationOf(query({ dataset: 'logs', calculation: { operator: 'avg', field: '@billedDuration' } })));
    expect(text).toContain('avg(if(match(');
    expect(text).toContain('toFloat64OrNull(trimBoth(');
    expect(Object.values(params).every((value) => value === 'billedDuration')).toBe(true);
  });
});

describe('groupKeyOf', () => {
  it('puts every event in one group when the query groups by nothing', () => {
    expect(render(groupKeyOf(query())).query).toBe("''");
  });

  it('joins the values of the grouping fields, naming a missing value', () => {
    const { query: text, params } = render(groupKeyOf(query({ groupBy: ['serviceName', '@faas.name'] })));
    expect(text).toBe(
      "concatWithSeparator(' / ', coalesce(nullIf(service_name, ''), '(none)'), coalesce(if(mapContains(attribute_values, {p0:String}), attribute_values[{p1:String}], NULL), '(none)'))",
    );
    expect(params).toEqual({ p0: 'faas.name', p1: 'faas.name' });
  });
});

describe('conditionsOf', () => {
  const where = (filters: AlertQueryDefinition['filters']) => render(conditionsOf(query({ filters }), 'project-1', period));

  it('keeps the events of the project inside the period', () => {
    expect(where([])).toEqual({
      query: "project_id = {p0:UUID} AND start_time >= {p1:DateTime64(3, 'UTC')} AND start_time < {p2:DateTime64(3, 'UTC')}",
      params: { p0: 'project-1', p1: '2026-12-08 12:46:00.000', p2: '2026-12-08 13:46:00.000' },
    });
  });

  it('compares text with text and numbers with numbers', () => {
    const { query: text, params } = where([
      { field: 'statusCode', operator: '=', value: 'ERROR' },
      { field: 'durationMs', operator: '>', value: '250' },
    ]);
    expect(text).toContain("(nullIf(status_code, '') = {p3:String})");
    expect(text).toContain('(duration_ms > {p4:Float64})');
    expect(params).toMatchObject({ p3: 'ERROR', p4: 250 });
  });

  it('keeps the events without the field when asked for a different value', () => {
    expect(where([{ field: 'name', operator: '!=', value: 'GET /health' }]).query).toContain("(ifNull(nullIf(name, '') != {p3:String}, 1))");
  });

  it('matches text ignoring case, escaping the wildcards of the value', () => {
    const { query: text, params } = where([
      { field: 'name', operator: 'contains', value: '50%_off' },
      { field: 'name', operator: 'not_contains', value: 'health' },
      { field: 'name', operator: 'starts_with', value: 'GET' },
      { field: 'name', operator: 'ends_with', value: '/users' },
    ]);
    expect(text).toContain("(nullIf(name, '') ILIKE {p3:String})");
    expect(text).toContain("(ifNull(nullIf(name, ''), '') NOT ILIKE {p4:String})");
    expect([params.p3, params.p4, params.p5, params.p6]).toEqual(['%50\\%\\_off%', '%health%', 'GET%', '%/users']);
  });
});

describe('sliceOf', () => {
  it('starts each slice at a whole step since the epoch', () => {
    expect(render(sliceOf(query(), 120)).query).toBe("toDateTime64(intDiv(toUnixTimestamp(start_time), 120) * 120, 3, 'UTC')");
  });
});

describe('seriesStepSeconds', () => {
  it('slices the window in about sixty slices of whole minutes', () => {
    expect(seriesStepSeconds(60)).toBe(60);
    expect(seriesStepSeconds(5)).toBe(60);
    expect(seriesStepSeconds(1440)).toBe(24 * 60);
    expect(seriesStepSeconds(90)).toBe(120);
  });
});
