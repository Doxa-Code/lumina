import { describe, expect, it } from 'vitest';
import { metricChartOf, movedWidgetsOf, statFormatOf } from './widget-content';

describe('metricChartOf', () => {
  it('draws a timeseries as a line unless the widget asks for an area', () => {
    expect(metricChartOf({ metricName: 'http.duration' })).toBe('line');
    expect(metricChartOf({ chartType: 'area' })).toBe('area');
    expect(metricChartOf({ chartType: 'bars' })).toBe('line');
  });
});

describe('statFormatOf', () => {
  it('reads the unit and the format of a stat, ignoring what is not text', () => {
    expect(statFormatOf({ unit: 'ms', format: 'bytes' })).toEqual({ unit: 'ms', format: 'bytes' });
    expect(statFormatOf({ unit: 5 })).toEqual({ unit: '', format: null });
  });
});

describe('movedWidgetsOf', () => {
  const before = [
    { i: 'w1', x: 0, y: 0, w: 6, h: 3 },
    { i: 'w2', x: 6, y: 0, w: 6, h: 3 },
  ];

  it('finds nothing when the grid reports the layout it already had, as it does when it opens', () => {
    expect(movedWidgetsOf(before, before.map((item) => ({ ...item })))).toEqual([]);
  });

  it('answers the new position of each widget that moved or was resized', () => {
    const after = [
      { i: 'w1', x: 0, y: 3, w: 6, h: 3 },
      { i: 'w2', x: 6, y: 0, w: 6, h: 4 },
    ];

    expect(movedWidgetsOf(before, after)).toEqual([
      { id: 'w1', position: { x: 0, y: 3, w: 6, h: 3 } },
      { id: 'w2', position: { x: 6, y: 0, w: 6, h: 4 } },
    ]);
  });

  it('answers a widget the previous layout did not have', () => {
    expect(movedWidgetsOf(before, [...before, { i: 'w3', x: 0, y: 3, w: 6, h: 3 }])).toEqual([
      { id: 'w3', position: { x: 0, y: 3, w: 6, h: 3 } },
    ]);
  });
});
