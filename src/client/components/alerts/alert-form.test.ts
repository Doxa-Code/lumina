import { describe, expect, it } from 'vitest';
import {
  CONDITION_OPTIONS,
  DATA_SOURCE_OPTIONS,
  EMPTY_ALERT_FORM,
  SEVERITY_OPTIONS,
  alertChangesOf,
  alertFormOf,
  newAlertOf,
  optionValueOf,
  type AlertForm,
  type EditableAlert,
} from './alert-form';

const form = (changes: Partial<AlertForm> = {}): AlertForm => ({ ...EMPTY_ALERT_FORM, name: 'High error rate', ...changes });

const alert = (changes: Partial<EditableAlert> = {}): EditableAlert => ({
  id: '0b0f6f0e-5d0c-4f43-9d55-6f4a6f0c9a11',
  name: 'Slow checkout',
  description: 'Checkout latency',
  dataSource: 'trace',
  queryConfig: { serviceName: 'checkout', metricType: 'p99' },
  conditionType: 'above',
  threshold: { value: 800, duration: '10m' },
  severity: 'critical',
  notificationChannelIds: ['channel-1', 'channel-2'],
  enabled: false,
  ...changes,
});

describe('the options of the alert form', () => {
  it('offers every data source, condition and severity the API accepts', () => {
    expect(DATA_SOURCE_OPTIONS.map((option) => option.value)).toEqual(['trace', 'metric', 'log', 'error']);
    expect(CONDITION_OPTIONS.map((option) => option.value)).toEqual(['above', 'below', 'change_percent', 'anomaly', 'absence']);
    expect(SEVERITY_OPTIONS.map((option) => option.value)).toEqual(['critical', 'warning', 'info']);
  });

  it('finds the option a select reported by its value', () => {
    expect(optionValueOf(DATA_SOURCE_OPTIONS, 'metric')).toBe('metric');
    expect(optionValueOf(SEVERITY_OPTIONS, 'info')).toBe('info');
  });

  it('answers null for a value that is not an option', () => {
    expect(optionValueOf(CONDITION_OPTIONS, 'equals')).toBeNull();
    expect(optionValueOf(CONDITION_OPTIONS, '')).toBeNull();
  });
});

describe('newAlertOf', () => {
  it('starts from a trace alert that fires above 100 with warning severity', () => {
    expect(newAlertOf(form())).toEqual({
      name: 'High error rate',
      description: undefined,
      dataSource: 'trace',
      queryConfig: { metricName: undefined, serviceName: undefined },
      conditionType: 'above',
      threshold: { value: 100, duration: '5m' },
      severity: 'warning',
      notificationChannelIds: [],
      enabled: true,
    });
  });

  it('sends what the form holds', () => {
    const created = newAlertOf(
      form({
        description: 'Too many 5xx',
        dataSource: 'metric',
        metricName: 'http.server.errors',
        serviceName: 'api-gateway',
        conditionType: 'below',
        thresholdValue: 2.5,
        severity: 'critical',
        channelId: 'channel-9',
        enabled: false,
      }),
    );

    expect(created).toEqual({
      name: 'High error rate',
      description: 'Too many 5xx',
      dataSource: 'metric',
      queryConfig: { metricName: 'http.server.errors', serviceName: 'api-gateway' },
      conditionType: 'below',
      threshold: { value: 2.5, duration: '5m' },
      severity: 'critical',
      notificationChannelIds: ['channel-9'],
      enabled: false,
    });
  });
});

describe('alertFormOf', () => {
  it('fills the form from the alert', () => {
    expect(alertFormOf(alert())).toEqual({
      name: 'Slow checkout',
      description: 'Checkout latency',
      dataSource: 'trace',
      metricName: '',
      serviceName: 'checkout',
      conditionType: 'above',
      thresholdValue: 800,
      severity: 'critical',
      channelId: 'channel-1',
      enabled: false,
    });
  });

  it('leaves empty what the alert does not hold', () => {
    const filled = alertFormOf(alert({ description: null, queryConfig: {}, threshold: {}, notificationChannelIds: [] }));

    expect(filled.description).toBe('');
    expect(filled.metricName).toBe('');
    expect(filled.serviceName).toBe('');
    expect(filled.thresholdValue).toBe(0);
    expect(filled.channelId).toBe('');
  });

  it('reads a threshold stored as text', () => {
    expect(alertFormOf(alert({ threshold: { value: '42.5' } })).thresholdValue).toBe(42.5);
  });

  it('ignores query values that are not text', () => {
    const filled = alertFormOf(alert({ queryConfig: { metricName: 12, serviceName: { name: 'api' } } }));

    expect(filled.metricName).toBe('');
    expect(filled.serviceName).toBe('');
  });
});

describe('alertChangesOf', () => {
  it('changes what the form shows and keeps the query and threshold keys it does not show', () => {
    const current = alert();
    const changes = alertChangesOf(
      current,
      form({ name: 'Slow checkout (p99)', description: '', serviceName: 'checkout-v2', conditionType: 'below', thresholdValue: 900, severity: 'warning', channelId: 'channel-1' }),
    );

    expect(changes).toEqual({
      id: current.id,
      name: 'Slow checkout (p99)',
      description: '',
      queryConfig: { serviceName: 'checkout-v2', metricType: 'p99', metricName: undefined },
      conditionType: 'below',
      threshold: { value: 900, duration: '10m' },
      severity: 'warning',
    });
  });

  it('keeps every channel of the alert while the form still shows its first one', () => {
    const changes = alertChangesOf(alert(), form({ channelId: 'channel-1' }));

    expect(changes).not.toHaveProperty('notificationChannelIds');
  });

  it('notifies only the channel chosen in the form once it changes', () => {
    expect(alertChangesOf(alert(), form({ channelId: 'channel-7' })).notificationChannelIds).toEqual(['channel-7']);
  });

  it('never sends the data source or the enabled flag, which the API does not change here', () => {
    const changes = alertChangesOf(alert(), form({ dataSource: 'log', enabled: true, channelId: 'channel-1' }));

    expect(changes).not.toHaveProperty('dataSource');
    expect(changes).not.toHaveProperty('enabled');
  });
});
