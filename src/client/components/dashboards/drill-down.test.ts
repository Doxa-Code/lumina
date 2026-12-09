import { describe, expect, it } from 'vitest';
import type { AlertQueryDefinition } from '../../../shared/alert-definition';
import { drillDownOf, sliceOf } from './drill-down';

const SLICE = { from: new Date('2026-12-08T11:00:00.000Z'), to: new Date('2026-12-08T11:05:00.000Z') };

const query = (changes: Partial<AlertQueryDefinition>): AlertQueryDefinition => ({
  dataset: 'traces',
  filters: [],
  calculation: { operator: 'count', field: null },
  groupBy: [],
  ...changes,
});

const paramsOf = (path: string) => Object.fromEntries(new URL(path, 'http://tracklime.test').searchParams.entries());
const attrsOf = (path: string) => new URL(path, 'http://tracklime.test').searchParams.getAll('attr');

describe('drillDownOf', () => {
  it('opens the traces of the slice, with the filters of the query the trace list can apply', () => {
    const drill = drillDownOf(
      query({
        filters: [
          { field: 'serviceName', operator: '=', value: 'checkout' },
          { field: 'statusCode', operator: '=', value: 'ERROR' },
          { field: 'name', operator: 'contains', value: 'POST' },
          { field: '@http.route', operator: '=', value: '/pay' },
        ],
      }),
      { ...SLICE, group: '' },
    );

    expect(drill?.path.startsWith('/traces?')).toBe(true);
    expect(paramsOf(drill!.path)).toMatchObject({
      serviceName: 'checkout',
      status: 'ERROR',
      search: 'POST',
      from: '2026-12-08T11:00:00.000Z',
      to: '2026-12-08T11:05:00.000Z',
    });
    expect(attrsOf(drill!.path)).toEqual(['http.route=/pay']);
    expect(drill?.ignored).toEqual([]);
  });

  it('narrows to the group of the point, one value per grouping field', () => {
    const drill = drillDownOf(query({ groupBy: ['serviceName', '@http.status_code'] }), { ...SLICE, group: 'billing / 500' });

    expect(paramsOf(drill!.path)).toMatchObject({ serviceName: 'billing' });
    expect(attrsOf(drill!.path)).toEqual(['http.status_code=500']);
  });

  it('leaves out a group value that stands for events without the field', () => {
    const drill = drillDownOf(query({ groupBy: ['@tenant'] }), { ...SLICE, group: '(none)' });

    expect(attrsOf(drill!.path)).toEqual([]);
  });

  it('lists the filters the trace list cannot apply, so the screen can say they were left out', () => {
    const drill = drillDownOf(query({ filters: [{ field: 'durationMs', operator: '>', value: '500' }] }), { ...SLICE, group: '' });

    expect(drill?.ignored).toEqual(['durationMs > 500']);
  });

  it('opens the logs of the slice, with the service, the level, the text and the attributes', () => {
    const drill = drillDownOf(
      query({
        dataset: 'logs',
        filters: [
          { field: 'severityNumber', operator: '>=', value: '17' },
          { field: 'body', operator: 'contains', value: 'timeout' },
        ],
        groupBy: ['serviceName'],
      }),
      { ...SLICE, group: 'checkout' },
    );

    expect(drill?.path.startsWith('/logs?')).toBe(true);
    expect(paramsOf(drill!.path)).toMatchObject({ serviceName: 'checkout', severity: '17', search: 'timeout', from: '2026-12-08T11:00:00.000Z' });
  });

  it('has nothing to open for a query of metrics', () => {
    expect(drillDownOf(query({ dataset: 'metrics' }), { ...SLICE, group: '' })).toBeNull();
  });
});

describe('sliceOf', () => {
  const times = [new Date('2026-12-08T11:00:00Z'), new Date('2026-12-08T11:10:00Z')];
  const end = new Date('2026-12-08T12:00:00Z');

  it('runs from a point to the next point of the series, since the slices between hold no events', () => {
    expect(sliceOf(times, 0, end)).toEqual({ from: times[0], to: times[1] });
  });

  it('runs from the last point to the end of the period', () => {
    expect(sliceOf(times, 1, end)).toEqual({ from: times[1], to: end });
  });
});
