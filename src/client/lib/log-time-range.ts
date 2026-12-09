/** The periods the logs page offers, counted back from now. */
export const LOG_TIME_RANGES = [
  { value: '15m', label: 'Last 15 minutes', minutes: 15 },
  { value: '1h', label: 'Last hour', minutes: 60 },
  { value: '4h', label: 'Last 4 hours', minutes: 4 * 60 },
  { value: '24h', label: 'Last 24 hours', minutes: 24 * 60 },
  { value: '7d', label: 'Last 7 days', minutes: 7 * 24 * 60 },
  { value: '30d', label: 'Last 30 days', minutes: 30 * 24 * 60 },
] as const;

export type LogTimeRange = (typeof LOG_TIME_RANGES)[number]['value'];
export const DEFAULT_LOG_TIME_RANGE: LogTimeRange = '1h';

const MINUTE_MS = 60_000;

const instant = (text: string | null): Date | null => {
  if (!text) return null;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** The period to search: the absolute one of the link (`from`, `to`), or the relative range back from now. */
export function periodOf(selection: { range: string; from: string | null; to: string | null }, now: Date): { from: string; to: string } {
  const from = instant(selection.from);
  if (from) return { from: from.toISOString(), to: (instant(selection.to) ?? now).toISOString() };
  const range = LOG_TIME_RANGES.find((option) => option.value === selection.range) ?? LOG_TIME_RANGES[1];
  return { from: new Date(now.getTime() - range.minutes * MINUTE_MS).toISOString(), to: now.toISOString() };
}

/** The period of one histogram bar, to zoom in on it. */
export function zoomedPeriod(bucketStart: string, bucketSeconds: number): { from: string; to: string } {
  const start = new Date(bucketStart);
  return { from: start.toISOString(), to: new Date(start.getTime() + bucketSeconds * 1000).toISOString() };
}
