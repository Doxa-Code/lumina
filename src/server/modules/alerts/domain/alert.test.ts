import { describe, expect, it } from 'vitest';
import type { AlertDefinition } from '../../../../shared/alert-definition.js';
import { Alert } from './alert.js';
import { AlertCheck } from './alert-check.js';

const createdAt = new Date('2026-12-08T13:00:00.000Z');

const definition = (changes: Partial<AlertDefinition> = {}): AlertDefinition => ({
  name: 'errors-in-lambda-logs-alert',
  description: 'Triggers when there are errors in the logs of AWS Lambda functions',
  query: {
    dataset: 'logs',
    filters: [{ field: 'severityText', operator: '=', value: 'ERROR' }],
    calculation: { operator: 'max', field: '@billedDuration' },
    groupBy: ['serviceName'],
  },
  threshold: { operator: '>', value: 0 },
  windowMinutes: 60,
  frequencyMinutes: 10,
  channelIds: [],
  severity: 'warning',
  ...changes,
});

const newAlert = (changes: Partial<AlertDefinition> = {}) => {
  const result = Alert.create({ id: 'alert-1', projectId: 'project-1', createdBy: 'user-1', definition: definition(changes), now: createdAt });
  if (!result.ok) expect.fail(result.error.message);
  return result.value;
};

const minutesAfter = (minutes: number) => new Date(createdAt.getTime() + minutes * 60_000);
const triggered = (at: Date) => AlertCheck.of({ operator: '>', value: 0 }, 'max', [{ group: 'a', value: 1 }], at);
const passed = (at: Date) => AlertCheck.of({ operator: '>', value: 0 }, 'max', [{ group: 'a', value: 0 }], at);

describe('Alert', () => {
  it('starts enabled, ok and never checked', () => {
    const alert = newAlert();
    expect(alert.enabled).toBe(true);
    expect(alert.state).toBe('ok');
    expect(alert.lastCheckedAt).toBeNull();
    expect(alert.definition.name).toBe('errors-in-lambda-logs-alert');
  });

  it.each([0, -5, 1441])('refuses a window of %d minutes', (windowMinutes) => {
    const result = Alert.create({ id: 'a', projectId: 'p', createdBy: null, definition: definition({ windowMinutes }), now: createdAt });
    expect(!result.ok && result.error.code).toBe('ALERT_WINDOW_OUT_OF_RANGE');
  });

  it.each([0, 1441])('refuses a frequency of %d minutes', (frequencyMinutes) => {
    const result = Alert.create({ id: 'a', projectId: 'p', createdBy: null, definition: definition({ frequencyMinutes }), now: createdAt });
    expect(!result.ok && result.error.code).toBe('ALERT_FREQUENCY_OUT_OF_RANGE');
  });

  it('refuses a query with a field the dataset does not have', () => {
    const result = Alert.create({
      id: 'a',
      projectId: 'p',
      createdBy: null,
      definition: definition({ query: { ...definition().query, groupBy: ['durationMs'] } }),
      now: createdAt,
    });
    expect(!result.ok && result.error.code).toBe('ALERT_FIELD_UNKNOWN');
  });

  it('is due when never checked, and again once its frequency has passed since the last check', () => {
    const alert = newAlert();
    expect(alert.isDueAt(createdAt)).toBe(true);

    alert.record(passed(minutesAfter(0)));
    expect(alert.isDueAt(minutesAfter(9))).toBe(false);
    expect(alert.isDueAt(minutesAfter(10))).toBe(true);
  });

  it('tolerates the scheduler running a little early, so a 10 minute alert is not skipped to 11 minutes', () => {
    const alert = newAlert();
    alert.record(passed(new Date(createdAt.getTime() + 500)));
    expect(alert.isDueAt(minutesAfter(10))).toBe(true);
  });

  it('is never due while disabled', () => {
    const alert = Alert.reconstitute({ ...newAlert().snapshot(), enabled: false });
    expect(alert.isDueAt(minutesAfter(60))).toBe(false);
  });

  it('starts firing on the first triggered check and resolves on the first passed one', () => {
    const alert = newAlert();

    expect(alert.record(triggered(minutesAfter(0)))).toBe('triggered');
    expect(alert.state).toBe('firing');
    expect(alert.lastTriggeredAt).toEqual(minutesAfter(0));

    expect(alert.record(triggered(minutesAfter(10)))).toBeNull();
    expect(alert.lastTriggeredAt).toEqual(minutesAfter(0));

    expect(alert.record(passed(minutesAfter(20)))).toBe('resolved');
    expect(alert.state).toBe('ok');
    expect(alert.lastCheckedAt).toEqual(minutesAfter(20));
  });

  it('keeps a silenced alert silenced: it records the check and changes nothing else', () => {
    const alert = Alert.reconstitute({ ...newAlert().snapshot(), state: 'silenced' });
    expect(alert.record(triggered(minutesAfter(0)))).toBeNull();
    expect(alert.state).toBe('silenced');
    expect(alert.lastCheckedAt).toEqual(minutesAfter(0));
  });

  it('changes its definition and keeps its state', () => {
    const alert = newAlert();
    alert.record(triggered(minutesAfter(0)));

    const result = alert.define(definition({ name: 'renamed', threshold: { operator: '>=', value: 10 } }), minutesAfter(1));

    expect(result.ok).toBe(true);
    expect(alert.definition.name).toBe('renamed');
    expect(alert.definition.threshold).toEqual({ operator: '>=', value: 10 });
    expect(alert.state).toBe('firing');
    expect(alert.updatedAt).toEqual(minutesAfter(1));
  });

  it('keeps its definition when the new one is invalid', () => {
    const alert = newAlert();
    const result = alert.define(definition({ name: 'renamed', windowMinutes: 0 }), minutesAfter(1));
    expect(result.ok).toBe(false);
    expect(alert.definition.name).toBe('errors-in-lambda-logs-alert');
  });
});
