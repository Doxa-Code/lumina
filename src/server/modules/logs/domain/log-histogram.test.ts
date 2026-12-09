import { describe, expect, it } from 'vitest';
import { fillHistogram } from './log-histogram';

describe('fillHistogram', () => {
  const period = { from: new Date('2026-12-08T11:00:30Z'), to: new Date('2026-12-08T11:04:00Z') };

  it('has one bucket per step from the start of the first to the end of the period, empty ones at zero', () => {
    const buckets = fillHistogram(period, 60, [
      { start: new Date('2026-12-08T11:02:00Z'), total: 5, errors: 1, warnings: 2 },
    ]);

    expect(buckets.map((bucket) => bucket.start.toISOString())).toEqual([
      '2026-12-08T11:00:00.000Z',
      '2026-12-08T11:01:00.000Z',
      '2026-12-08T11:02:00.000Z',
      '2026-12-08T11:03:00.000Z',
    ]);
    expect(buckets[0]).toEqual({ start: new Date('2026-12-08T11:00:00Z'), total: 0, errors: 0, warnings: 0 });
    expect(buckets[2]).toEqual({ start: new Date('2026-12-08T11:02:00Z'), total: 5, errors: 1, warnings: 2 });
  });
});
