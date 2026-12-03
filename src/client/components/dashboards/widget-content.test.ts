import { describe, expect, it } from 'vitest';
import { widgetContentOf } from './widget-content';

describe('widgetContentOf', () => {
  const points = [
    { timestamp: '2026-12-03T10:00:00.000Z', value: 12.5 },
    { timestamp: '2026-12-03T10:01:00.000Z', value: null },
  ];

  it('draws a timeseries as a line unless the widget asks for an area', () => {
    expect(widgetContentOf({ type: 'metric_timeseries', config: { metricName: 'http.duration' } }, points)).toEqual({
      kind: 'metric_timeseries',
      points,
      chartType: 'line',
    });
    expect(widgetContentOf({ type: 'metric_timeseries', config: { chartType: 'area' } }, points)).toMatchObject({ chartType: 'area' });
    expect(widgetContentOf({ type: 'metric_timeseries', config: { chartType: 'bars' } }, points)).toMatchObject({ chartType: 'line' });
  });

  it('reads the unit and the format of a stat', () => {
    expect(widgetContentOf({ type: 'metric_stat', config: { unit: 'ms', format: 'bytes' } }, points)).toEqual({
      kind: 'metric_stat',
      points,
      unit: 'ms',
      format: 'bytes',
    });
    expect(widgetContentOf({ type: 'metric_stat', config: { unit: 5 } }, [])).toEqual({ kind: 'metric_stat', points: [], unit: '', format: null });
  });

  it('keeps of a trace only what the list shows', () => {
    const trace = { id: 's1', traceId: 't1', serviceName: 'api', name: 'GET /', statusCode: 'OK', startTime: '2026-12-03T10:00:00.000Z', durationMs: null };

    expect(widgetContentOf({ type: 'trace_list', config: {} }, [{ ...trace, endTime: '2026-12-03T10:00:01.000Z' }])).toEqual({
      kind: 'trace_list',
      traces: [trace],
    });
  });

  it('reads the logs with their severity as the API stores it, in text', () => {
    const log = { id: 'l1', timestamp: '2026-12-03T10:00:00.000Z', severityNumber: '17', severityText: null, body: null, serviceName: 'api' };

    expect(widgetContentOf({ type: 'log_stream', config: {} }, [{ ...log, attributes: { a: 1 } }])).toEqual({ kind: 'log_stream', logs: [log] });
  });

  it('accepts an alert that never fired', () => {
    const alert = { id: 'a1', name: 'High errors', severity: 'critical', state: 'ok' };

    expect(widgetContentOf({ type: 'alert_list', config: {} }, [{ ...alert, lastTriggeredAt: undefined }])).toEqual({
      kind: 'alert_list',
      alerts: [alert],
    });
    expect(widgetContentOf({ type: 'alert_list', config: {} }, [{ ...alert, lastTriggeredAt: '2026-12-03T10:00:00.000Z' }])).toMatchObject({
      alerts: [{ lastTriggeredAt: '2026-12-03T10:00:00.000Z' }],
    });
  });

  it('shows the markdown the API answers, or the one in the config, or nothing', () => {
    expect(widgetContentOf({ type: 'markdown', config: { content: 'old' } }, { content: '# New' })).toEqual({ kind: 'markdown', content: '# New' });
    expect(widgetContentOf({ type: 'markdown', config: { content: 'old' } }, { content: undefined })).toEqual({ kind: 'markdown', content: 'old' });
    expect(widgetContentOf({ type: 'markdown', config: {} }, {})).toEqual({ kind: 'markdown', content: '' });
  });

  it('says when the data is not what the widget type draws', () => {
    expect(widgetContentOf({ type: 'metric_stat', config: {} }, { message: 'Widget type not yet implemented' })).toEqual({ kind: 'unexpected' });
    expect(widgetContentOf({ type: 'trace_list', config: {} }, points)).toEqual({ kind: 'unexpected' });
    expect(widgetContentOf({ type: 'markdown', config: {} }, points)).toEqual({ kind: 'unexpected' });
  });

  it('says when no widget draws the type yet', () => {
    expect(widgetContentOf({ type: 'heatmap', config: {} }, { message: 'Widget type not yet implemented' })).toEqual({ kind: 'not_implemented' });
    expect(widgetContentOf({ type: 'metric_gauge', config: {} }, points)).toEqual({ kind: 'not_implemented' });
  });
});
