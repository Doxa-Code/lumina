import { describe, expect, it } from 'vitest';
import { histogramBucketSeconds, logSearchPeriod } from './log-search-period';

const now = new Date('2026-12-08T12:00:00Z');

describe('logSearchPeriod', () => {
  it('covers the last hour when no period is given', () => {
    const period = logSearchPeriod(now);
    expect(period.ok && period.value).toEqual({ from: new Date('2026-12-08T11:00:00Z'), to: now });
  });

  it('covers the hour before the end when only the end is given', () => {
    const period = logSearchPeriod(now, undefined, new Date('2026-12-01T00:00:00Z'));
    expect(period.ok && period.value.from).toEqual(new Date('2026-11-30T23:00:00Z'));
  });

  it('refuses a period that starts after it ends', () => {
    const period = logSearchPeriod(now, now, new Date('2026-12-08T11:00:00Z'));
    expect(!period.ok && period.error.code).toBe('LOG_SEARCH_PERIOD_INVALID');
  });

  it('refuses a period longer than 31 days', () => {
    const period = logSearchPeriod(now, new Date('2026-11-01T00:00:00Z'), now);
    expect(!period.ok && period.error.code).toBe('LOG_SEARCH_PERIOD_INVALID');
  });
});

describe('histogramBucketSeconds', () => {
  const span = (seconds: number) => ({ from: new Date(now.getTime() - seconds * 1000), to: now });

  it('picks the smallest bucket that keeps the histogram at 60 bars or fewer', () => {
    expect(histogramBucketSeconds(span(5 * 60))).toBe(10);
    expect(histogramBucketSeconds(span(60 * 60))).toBe(60);
    expect(histogramBucketSeconds(span(24 * 60 * 60))).toBe(30 * 60);
    expect(histogramBucketSeconds(span(7 * 24 * 60 * 60))).toBe(3 * 60 * 60);
  });

  it('uses one day for the longest periods', () => {
    expect(histogramBucketSeconds(span(31 * 24 * 60 * 60))).toBe(24 * 60 * 60);
  });
});
