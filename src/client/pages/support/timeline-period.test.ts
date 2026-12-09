import { describe, expect, it } from 'vitest';
import { timelinePeriodOf } from './timeline-period';

describe('timelinePeriodOf', () => {
  it('ends now and spans the days chosen', () => {
    const now = new Date('2026-12-08T12:00:00Z');

    expect(timelinePeriodOf(7, now)).toEqual({ from: new Date('2026-12-01T12:00:00Z'), to: now });
  });
});
