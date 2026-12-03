import { describe, expect, it } from 'vitest';
import { channelNamesOf, queryTextOf, thresholdTextOf } from './alert-text';

describe('thresholdTextOf', () => {
  it('reads the condition together with the value', () => {
    expect(thresholdTextOf({ conditionType: 'above', threshold: { value: 100, duration: '5m' } })).toBe('Above 100');
    expect(thresholdTextOf({ conditionType: 'below', threshold: { value: 0.5 } })).toBe('Below 0.5');
    expect(thresholdTextOf({ conditionType: 'change_percent', threshold: { value: 20 } })).toBe('Change over 20%');
  });

  it('shows a value stored as text', () => {
    expect(thresholdTextOf({ conditionType: 'above', threshold: { value: '250' } })).toBe('Above 250');
  });

  it('shows a dash when the alert has no usable value', () => {
    expect(thresholdTextOf({ conditionType: 'above', threshold: {} })).toBe('Above —');
    expect(thresholdTextOf({ conditionType: 'below', threshold: { value: { max: 3 } } })).toBe('Below —');
  });

  it('describes the conditions that do not compare with a value', () => {
    expect(thresholdTextOf({ conditionType: 'anomaly', threshold: { value: 100 } })).toBe('Anomaly');
    expect(thresholdTextOf({ conditionType: 'absence', threshold: { value: 100, duration: '15m' } })).toBe('No data for 15m');
    expect(thresholdTextOf({ conditionType: 'absence', threshold: {} })).toBe('No data');
  });
});

describe('queryTextOf', () => {
  it('shows only the data source when the alert reads everything', () => {
    expect(queryTextOf({ dataSource: 'trace', queryConfig: {} })).toBe('trace');
  });

  it('lists the filters of the query after the data source', () => {
    expect(queryTextOf({ dataSource: 'metric', queryConfig: { metricName: 'http.server.duration', serviceName: 'api' } })).toBe(
      'metric · metricName=http.server.duration · serviceName=api',
    );
  });

  it('leaves out empty filters and shows the other values as JSON', () => {
    expect(queryTextOf({ dataSource: 'log', queryConfig: { serviceName: '', pattern: null, severityNumber: 17, tags: ['a'] } })).toBe(
      'log · severityNumber=17 · tags=["a"]',
    );
  });
});

describe('channelNamesOf', () => {
  const channels = [
    { id: 'channel-1', name: 'On-call Slack' },
    { id: 'channel-2', name: 'Ops email' },
  ];

  it('names the channels in the order the alert notifies them', () => {
    expect(channelNamesOf(['channel-2', 'channel-1'], channels)).toEqual(['Ops email', 'On-call Slack']);
  });

  it('leaves out a channel that no longer exists', () => {
    expect(channelNamesOf(['gone', 'channel-1'], channels)).toEqual(['On-call Slack']);
  });

  it('answers an empty list for an alert without channels', () => {
    expect(channelNamesOf([], channels)).toEqual([]);
  });
});
