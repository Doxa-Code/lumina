import type { LogSearchPeriod } from './log-search-period.js';

/** One bar of the log histogram: the logs from `start` for one bucket, and how many were errors and warnings. */
export interface HistogramBucket {
  start: Date;
  total: number;
  errors: number;
  warnings: number;
}

/** Every bucket of the period, in order, with the empty ones at zero so the time axis has no holes. */
export function fillHistogram(period: LogSearchPeriod, bucketSeconds: number, counted: readonly HistogramBucket[]): HistogramBucket[] {
  const step = bucketSeconds * 1000;
  const byStart = new Map(counted.map((bucket) => [bucket.start.getTime(), bucket]));
  const buckets: HistogramBucket[] = [];
  for (let start = Math.floor(period.from.getTime() / step) * step; start < period.to.getTime(); start += step) {
    buckets.push(byStart.get(start) ?? { start: new Date(start), total: 0, errors: 0, warnings: 0 });
  }
  return buckets;
}
