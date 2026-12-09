const HOUR_MS = 3_600_000;

/**
 * How many of the times fall into each of the hours before the end, oldest hour first.
 * The last bar is the hour that ends at the end.
 */
export function hourlyHistogram(times: readonly Date[], end: Date, hours: number): number[] {
  const histogram = new Array<number>(hours).fill(0);
  const start = end.getTime() - hours * HOUR_MS;
  for (const time of times) {
    const elapsed = time.getTime() - start;
    if (elapsed <= 0 || time.getTime() > end.getTime()) continue;
    const bar = Math.min(hours - 1, Math.floor(elapsed / HOUR_MS));
    histogram[bar] = (histogram[bar] ?? 0) + 1;
  }
  return histogram;
}

/** How much the current count moved from the previous one, in whole percent; null when there was nothing before. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
