import { describe, expect, it } from 'vitest';
import {
  EMPTY_ALERT_DRAFT,
  ERRORS_ALERT_DRAFT,
  checkLabelOf,
  axisEndOf,
  chartOf,
  draftFromSearch,
  draftOfBuilderQuery,
  draftUrlOf,
  durationTextOf,
  fieldOptionsOf,
  invalidDraftMessageOf,
} from './alert-draft';

describe('the draft of a new alert', () => {
  it('travels in the address, so the alert page opens with the query that asked for it', () => {
    const url = draftUrlOf(ERRORS_ALERT_DRAFT);
    expect(url.startsWith('/alerts/new?draft=')).toBe(true);

    const draft = new URL(url, 'http://tracklime.test').searchParams.get('draft');
    expect(draftFromSearch(draft)).toEqual(ERRORS_ALERT_DRAFT);
  });

  it('starts empty when the address has no draft, or one that cannot be read', () => {
    expect(draftFromSearch(null)).toEqual(EMPTY_ALERT_DRAFT);
    expect(draftFromSearch('{not json')).toEqual(EMPTY_ALERT_DRAFT);
    expect(draftFromSearch(JSON.stringify({ query: { dataset: 'files' } }))).toEqual(EMPTY_ALERT_DRAFT);
  });

  it('fills what the address left out with the defaults', () => {
    const draft = draftFromSearch(JSON.stringify({ name: 'x', query: { dataset: 'logs', calculation: { operator: 'count' } } }));
    expect(draft).toEqual({
      ...EMPTY_ALERT_DRAFT,
      name: 'x',
      query: { dataset: 'logs', filters: [], calculation: { operator: 'count', field: null }, groupBy: [] },
    });
  });

  it('watches the errors of every service by default, from the errors page', () => {
    expect(ERRORS_ALERT_DRAFT.query).toEqual({
      dataset: 'traces',
      filters: [{ field: 'statusCode', operator: '=', value: 'ERROR' }],
      calculation: { operator: 'count', field: null },
      groupBy: ['serviceName'],
    });
    expect(ERRORS_ALERT_DRAFT.threshold).toEqual({ operator: '>', value: 0 });
  });
});

describe('draftOfBuilderQuery', () => {
  it('turns the query of the query builder into the query of an alert', () => {
    const draft = draftOfBuilderQuery({
      dataSource: 'metrics',
      aggregation: 'max',
      aggregationField: 'value',
      groupBy: ['name'],
      filters: [
        { field: 'name', operator: '=', value: 'requests' },
        { field: 'type', operator: '!=', value: 'gauge' },
        { field: 'attributes.http.route', operator: 'contains', value: '/users' },
        { field: 'attributes.*', operator: '=', value: 'x' },
      ],
    });

    expect(draft.query).toEqual({
      dataset: 'metrics',
      filters: [
        { field: 'metricName', operator: '=', value: 'requests' },
        { field: 'metricType', operator: '!=', value: 'gauge' },
        { field: '@http.route', operator: 'contains', value: '/users' },
      ],
      calculation: { operator: 'max', field: 'value' },
      groupBy: ['metricName'],
    });
    expect(draft.name).toBe('MAX(value) of metrics');
  });

  it('counts when the builder counts, and leaves out a field that is no number', () => {
    expect(draftOfBuilderQuery({ dataSource: 'traces', aggregation: 'count', aggregationField: '*', groupBy: [], filters: [] }).query.calculation).toEqual({
      operator: 'count',
      field: null,
    });
    expect(draftOfBuilderQuery({ dataSource: 'traces', aggregation: 'avg', aggregationField: 'serviceName', groupBy: [], filters: [] }).query.calculation).toEqual({
      operator: 'avg',
      field: null,
    });
  });
});

describe('fieldOptionsOf', () => {
  it('offers the columns of the dataset, and the numeric ones for a calculation', () => {
    expect(fieldOptionsOf('logs', 'any')).toEqual(['serviceName', 'severityText', 'severityNumber', 'body', 'traceId']);
    expect(fieldOptionsOf('traces', 'numeric')).toEqual(['durationMs']);
  });
});

describe('invalidDraftMessageOf', () => {
  it('tells what to fix before the draft goes to the server', () => {
    expect(invalidDraftMessageOf(EMPTY_ALERT_DRAFT)).toBe('Give the alert a name.');
    expect(invalidDraftMessageOf({ ...ERRORS_ALERT_DRAFT, query: { ...ERRORS_ALERT_DRAFT.query, calculation: { operator: 'avg', field: null } } })).toBe(
      'Choose the field the calculation reads.',
    );
    expect(invalidDraftMessageOf({ ...ERRORS_ALERT_DRAFT, threshold: { operator: '>', value: Number.NaN } })).toBe('The threshold must be a number.');
    expect(invalidDraftMessageOf(ERRORS_ALERT_DRAFT)).toBeNull();
  });
});

describe('texts of the alert page', () => {
  it('writes a duration in minutes, hours or days', () => {
    expect(durationTextOf(1)).toBe('1 min');
    expect(durationTextOf(60)).toBe('60 min');
    expect(durationTextOf(180)).toBe('3 hours');
    expect(durationTextOf(1440)).toBe('1 day');
  });

  it('names a check by how long ago it ran', () => {
    const now = new Date('2026-12-08T13:46:30.000Z');
    expect(checkLabelOf(new Date('2026-12-08T13:46:00.000Z'), now)).toBe('Now');
    expect(checkLabelOf(new Date('2026-12-08T13:36:00.000Z'), now)).toBe('10 min ago');
    expect(checkLabelOf(new Date('2026-12-08T10:46:00.000Z'), now)).toBe('3 h ago');
    expect(checkLabelOf(new Date('2026-12-06T13:46:00.000Z'), now)).toBe('2 d ago');
  });
});

describe('chartOf', () => {
  it('puts one row per slice with the value of each group, and lists the groups in the order of the table', () => {
    const series: Array<{ time: Date; values: Record<string, number> }> = [
      { time: new Date('2026-12-08T13:34:00.000Z'), values: { 'prod-slack-handler': 521 } },
      { time: new Date('2026-12-08T13:35:00.000Z'), values: { 'prod-vortex-command': 300, 'prod-slack-handler': 100 } },
    ];

    expect(chartOf(series, ['prod-vortex-command', 'prod-slack-handler', 'prod-logs-alerts-handler'])).toEqual({
      groups: ['prod-vortex-command', 'prod-slack-handler'],
      rows: [
        { time: Date.parse('2026-12-08T13:34:00.000Z'), 'prod-slack-handler': 521 },
        { time: Date.parse('2026-12-08T13:35:00.000Z'), 'prod-vortex-command': 300, 'prod-slack-handler': 100 },
      ],
    });
  });

  it('names the single group of an ungrouped query', () => {
    expect(chartOf([{ time: new Date(0), values: { '': 5 } }], [''])).toEqual({ groups: ['all'], rows: [{ time: 0, all: 5 }] });
  });
});

describe('axisEndOf', () => {
  it('ends the axis on a round number past the largest value', () => {
    expect(axisEndOf(661)).toBe(800);
    expect(axisEndOf(500)).toBe(600);
    expect(axisEndOf(81)).toBe(100);
    expect(axisEndOf(0.42)).toBe(0.5);
  });

  it('gives a small range when every value is zero', () => {
    expect(axisEndOf(0)).toBe(1);
  });
});
