import { describe, expect, it } from 'vitest';
import type { AlertDefinition } from '../../../../../shared/alert-definition.js';
import { Alert } from '../../domain/alert.js';
import { alertOfRow, rowOfAlert, type AlertRow } from './alert-row-mapper.js';

const at = new Date('2026-12-08T13:00:00.000Z');

const row = (changes: Partial<AlertRow>): AlertRow => ({
  id: 'alert-1',
  projectId: 'project-1',
  name: 'Slow checkout',
  description: null,
  dataSource: 'trace',
  queryConfig: {},
  conditionType: 'above',
  threshold: { value: 100, duration: '5m' },
  severity: 'warning',
  notificationChannelIds: [],
  notificationMessage: null,
  evaluationInterval: 60,
  windowMinutes: 5,
  enabled: true,
  state: 'ok',
  lastEvaluatedAt: null,
  lastTriggeredAt: null,
  firingStartedAt: null,
  labels: {},
  annotations: {},
  createdBy: null,
  createdAt: at,
  updatedAt: at,
  ...changes,
});

const definitionOf = (changes: Partial<AlertRow>) => alertOfRow(row(changes)).definition;

const definition: AlertDefinition = {
  name: 'errors-in-lambda-logs-alert',
  description: 'Errors in the logs',
  query: {
    dataset: 'logs',
    filters: [{ field: 'severityText', operator: '=', value: 'ERROR' }],
    calculation: { operator: 'max', field: '@billedDuration' },
    groupBy: ['serviceName'],
  },
  threshold: { operator: '>=', value: 0 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: ['9b2f0a35-7c55-4d55-8f9e-2a1d0c3b4e5f'],
  severity: 'critical',
};

describe('alert rows', () => {
  it('stores an alert and reads it back as it was', () => {
    const created = Alert.create({ id: 'alert-1', projectId: 'project-1', createdBy: 'user-1', definition, now: at });
    if (!created.ok) expect.fail(created.error.message);

    const stored = rowOfAlert(created.value);
    const read = alertOfRow({ ...row({}), ...stored, description: stored.description ?? null });

    expect(read.snapshot()).toEqual(created.value.snapshot());
  });

  it('keeps the columns of the older alerting filled, so its screens still read the alert', () => {
    const created = Alert.create({ id: 'alert-1', projectId: 'project-1', createdBy: null, definition, now: at });
    if (!created.ok) expect.fail(created.error.message);

    expect(rowOfAlert(created.value)).toMatchObject({
      dataSource: 'log',
      conditionType: 'above',
      evaluationInterval: 600,
      windowMinutes: 60,
      notificationChannelIds: definition.channelIds,
    });
  });

  it('reads the latency alerts of the older alerting as a percentile of the duration of root spans of the service', () => {
    expect(definitionOf({ queryConfig: { serviceName: 'checkout', metricType: 'latency', percentile: 95 } })).toMatchObject({
      query: {
        dataset: 'traces',
        filters: [{ field: 'serviceName', operator: '=', value: 'checkout' }],
        calculation: { operator: 'p95', field: 'durationMs' },
        groupBy: [],
      },
      threshold: { operator: '>', value: 100 },
      windowMinutes: 5,
      frequencyMinutes: 1,
    });
  });

  it('reads a count of spans, of logs and of errors from the older alerting', () => {
    expect(definitionOf({ queryConfig: {} }).query).toMatchObject({ dataset: 'traces', calculation: { operator: 'count', field: null } });
    expect(definitionOf({ dataSource: 'log', queryConfig: { serviceName: 'api', severityNumber: 17 } }).query).toEqual({
      dataset: 'logs',
      filters: [
        { field: 'serviceName', operator: '=', value: 'api' },
        { field: 'severityNumber', operator: '=', value: '17' },
      ],
      calculation: { operator: 'count', field: null },
      groupBy: [],
    });
    expect(definitionOf({ dataSource: 'error', queryConfig: {} }).query.filters).toEqual([{ field: 'statusCode', operator: '=', value: 'ERROR' }]);
  });

  it('reads an error rate of the older alerting as a count of errors, its closest query', () => {
    expect(definitionOf({ queryConfig: { metricType: 'error_rate' } }).query).toMatchObject({
      filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }],
      calculation: { operator: 'count', field: null },
    });
  });

  it('reads a metric alert of the older alerting as its aggregation of the value of the metric', () => {
    expect(definitionOf({ dataSource: 'metric', queryConfig: { metricName: 'cpu', aggregation: 'max' } }).query).toEqual({
      dataset: 'metrics',
      filters: [{ field: 'metricName', operator: '=', value: 'cpu' }],
      calculation: { operator: 'max', field: 'value' },
      groupBy: [],
    });
  });

  it('reads the conditions of the older alerting as thresholds', () => {
    expect(definitionOf({ conditionType: 'below', threshold: { value: '3' } }).threshold).toEqual({ operator: '<', value: 3 });
    expect(definitionOf({ conditionType: 'absence', threshold: { duration: '10m' } }).threshold).toEqual({ operator: '=', value: 0 });
    expect(definitionOf({ conditionType: 'absence' }).query.calculation).toEqual({ operator: 'count', field: null });
    expect(definitionOf({ conditionType: 'change_percent', threshold: { value: 20 } }).threshold).toEqual({ operator: '>', value: 20 });
  });

  it('rounds the evaluation interval of the older alerting up to whole minutes', () => {
    expect(definitionOf({ evaluationInterval: 30 }).frequencyMinutes).toBe(1);
    expect(definitionOf({ evaluationInterval: 90 }).frequencyMinutes).toBe(2);
  });
});
