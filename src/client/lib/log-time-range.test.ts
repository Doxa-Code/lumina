import { describe, expect, it } from 'vitest';
import { LOG_TIME_RANGES, periodOf, zoomedPeriod } from './log-time-range';

const now = new Date('2026-12-08T12:00:00Z');

describe('periodOf', () => {
  it('reads a relative range back from now', () => {
    expect(periodOf({ range: '15m', from: null, to: null }, now)).toEqual({ from: '2026-12-08T11:45:00.000Z', to: '2026-12-08T12:00:00.000Z' });
    expect(periodOf({ range: '7d', from: null, to: null }, now).from).toBe('2026-12-01T12:00:00.000Z');
  });

  it('falls back to the last hour for an unknown range', () => {
    expect(periodOf({ range: 'forever', from: null, to: null }, now).from).toBe('2026-12-08T11:00:00.000Z');
  });

  it('prefers an absolute period from the link', () => {
    expect(periodOf({ range: '15m', from: '2026-12-01T00:00:00Z', to: '2026-12-02T00:00:00Z' }, now)).toEqual({
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-02T00:00:00.000Z',
    });
  });

  it('ignores an absolute period that does not parse', () => {
    expect(periodOf({ range: '1h', from: 'yesterday', to: null }, now).from).toBe('2026-12-08T11:00:00.000Z');
  });

  it('offers ranges from 15 minutes to 30 days', () => {
    expect(LOG_TIME_RANGES.map((range) => range.value)).toEqual(['15m', '1h', '4h', '24h', '7d', '30d']);
  });
});

describe('zoomedPeriod', () => {
  it('is the bucket that was clicked', () => {
    expect(zoomedPeriod('2026-12-08T11:30:00.000Z', 60)).toEqual({ from: '2026-12-08T11:30:00.000Z', to: '2026-12-08T11:31:00.000Z' });
  });
});
