import { describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../../shared/alert-definition.js';
import { validateAlertQuery } from './alert-query.js';

const query = (changes: Partial<AlertQueryDefinition> = {}): AlertQueryDefinition => ({
  dataset: 'traces',
  filters: [],
  calculation: { operator: 'count', field: null },
  groupBy: [],
  ...changes,
});

describe('validateAlertQuery', () => {
  it('accepts a count with no field', () => {
    expect(validateAlertQuery(query())).toEqual({ ok: true, value: query() });
  });

  it('accepts a calculation of a numeric column and of an attribute', () => {
    expect(validateAlertQuery(query({ calculation: { operator: 'max', field: 'durationMs' } })).ok).toBe(true);
    expect(validateAlertQuery(query({ calculation: { operator: 'max', field: '@billedDuration' } })).ok).toBe(true);
  });

  it('drops the field of a count, which reads no field', () => {
    const result = validateAlertQuery(query({ calculation: { operator: 'count', field: 'durationMs' } }));
    expect(result.ok && result.value.calculation).toEqual({ operator: 'count', field: null });
  });

  it('refuses a calculation other than count without a field', () => {
    const result = validateAlertQuery(query({ calculation: { operator: 'avg', field: null } }));
    expect(!result.ok && result.error.code).toBe('ALERT_CALCULATION_FIELD_REQUIRED');
  });

  it('refuses a calculation of a column that is not a number', () => {
    const result = validateAlertQuery(query({ calculation: { operator: 'sum', field: 'serviceName' } }));
    expect(!result.ok && result.error.code).toBe('ALERT_CALCULATION_FIELD_NOT_NUMERIC');
    expect(!result.ok && result.error.params).toEqual({ field: 'serviceName' });
  });

  it('refuses a field the dataset does not have, in filters, group by and calculation', () => {
    const filtered = validateAlertQuery(query({ filters: [{ field: 'metricName', operator: '=', value: 'x' }] }));
    const grouped = validateAlertQuery(query({ dataset: 'logs', groupBy: ['durationMs'] }));
    const calculated = validateAlertQuery(query({ calculation: { operator: 'max', field: '@bad field' } }));

    expect(!filtered.ok && filtered.error).toMatchObject({ code: 'ALERT_FIELD_UNKNOWN', params: { field: 'metricName', dataset: 'traces' } });
    expect(!grouped.ok && grouped.error.code).toBe('ALERT_FIELD_UNKNOWN');
    expect(!calculated.ok && calculated.error.code).toBe('ALERT_FIELD_UNKNOWN');
  });

  it('accepts attributes in filters and group by', () => {
    const result = validateAlertQuery(
      query({ filters: [{ field: '@http.route', operator: '=', value: '/users' }], groupBy: ['@faas.name', 'serviceName'] }),
    );
    expect(result.ok).toBe(true);
  });
});
