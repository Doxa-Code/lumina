import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import { calculationOf, conditionsOf, groupKeyOf, seriesStepSeconds } from './alert-query-sql.js';

const dialect = new PgDialect();
const render = (fragment: SQL) => dialect.sqlToQuery(fragment);

const query = (changes: Partial<AlertQueryDefinition> = {}): AlertQueryDefinition => ({
  dataset: 'traces',
  filters: [],
  calculation: { operator: 'count', field: null },
  groupBy: [],
  ...changes,
});

const period = { from: new Date('2026-12-08T12:46:00.000Z'), to: new Date('2026-12-08T13:46:00.000Z') };

describe('calculationOf', () => {
  it('counts the events', () => {
    expect(render(calculationOf(query())).sql).toBe('count(*)::double precision');
  });

  it('folds a numeric column', () => {
    expect(render(calculationOf(query({ calculation: { operator: 'max', field: 'durationMs' } }))).sql).toBe('max("spans"."duration_ms")');
  });

  it('takes a percentile of the value of a metric', () => {
    const { sql } = render(calculationOf(query({ dataset: 'metrics', calculation: { operator: 'p95', field: 'value' } })));
    expect(sql).toBe('percentile_cont(0.95) within group (order by coalesce("metrics"."value_double", "metrics"."value_int"::double precision))');
  });

  it('reads an attribute as a number only when it holds one, from the event or its resource', () => {
    const { sql, params } = render(calculationOf(query({ dataset: 'logs', calculation: { operator: 'avg', field: '@billedDuration' } })));
    expect(sql).toContain('avg(case when coalesce("logs"."attributes" ->> $1, "logs"."resource_attributes" ->> $2) ~');
    expect(sql).toContain('then coalesce("logs"."attributes" ->> $3, "logs"."resource_attributes" ->> $4)::double precision end)');
    expect(params).toEqual(['billedDuration', 'billedDuration', 'billedDuration', 'billedDuration']);
  });
});

describe('groupKeyOf', () => {
  it('puts every event in one group when the query groups by nothing', () => {
    expect(render(groupKeyOf(query())).sql).toBe("''");
  });

  it('joins the values of the grouping fields, naming a missing value', () => {
    const { sql, params } = render(groupKeyOf(query({ groupBy: ['serviceName', '@faas.name'] })));
    expect(sql).toBe(
      `concat_ws(' / ', coalesce("spans"."service_name"::text, '(none)'), coalesce(coalesce("spans"."attributes" ->> $1, "spans"."resource_attributes" ->> $2), '(none)'))`,
    );
    expect(params).toEqual(['faas.name', 'faas.name']);
  });
});

describe('conditionsOf', () => {
  const where = (filters: AlertQueryDefinition['filters']) =>
    conditionsOf(query({ filters }), 'project-1', period).map((condition) => render(condition));

  it('keeps the events of the project inside the period', () => {
    const [project, from, to] = where([]);
    expect(project).toMatchObject({ sql: '"spans"."project_id" = $1', params: ['project-1'] });
    expect(from?.sql).toBe('"spans"."start_time" >= $1');
    expect(to?.sql).toBe('"spans"."start_time" < $1');
  });

  it('compares text with text and numbers with numbers', () => {
    const [, , , status, duration] = where([
      { field: 'statusCode', operator: '=', value: 'ERROR' },
      { field: 'durationMs', operator: '>', value: '250' },
    ]);
    expect(status).toMatchObject({ sql: '"spans"."status_code"::text = $1', params: ['ERROR'] });
    expect(duration).toMatchObject({ sql: '"spans"."duration_ms" > $1', params: [250] });
  });

  it('keeps the events without the field when asked for a different value', () => {
    const [, , , condition] = where([{ field: 'name', operator: '!=', value: 'GET /health' }]);
    expect(condition?.sql).toBe('"spans"."name"::text is distinct from $1');
  });

  it('matches text ignoring case, escaping the wildcards of the value', () => {
    const conditions = where([
      { field: 'name', operator: 'contains', value: '50%_off' },
      { field: 'name', operator: 'not_contains', value: 'health' },
      { field: 'name', operator: 'starts_with', value: 'GET' },
      { field: 'name', operator: 'ends_with', value: '/users' },
    ]).slice(3);
    expect(conditions.map((condition) => condition.sql)).toEqual([
      `"spans"."name"::text ilike $1 escape '\\'`,
      `coalesce("spans"."name"::text, '') not ilike $1 escape '\\'`,
      `"spans"."name"::text ilike $1 escape '\\'`,
      `"spans"."name"::text ilike $1 escape '\\'`,
    ]);
    expect(conditions.map((condition) => condition.params[0])).toEqual(['%50\\%\\_off%', '%health%', 'GET%', '%/users']);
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
