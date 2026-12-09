import { formatDuration } from './utils';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

function bytes(value: number): string {
  let amount = Math.abs(value);
  let unit = 0;
  while (amount >= 1024 && unit < BYTE_UNITS.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  const digits = amount >= 100 || unit === 0 ? 0 : 1;
  const shown = Number(amount.toFixed(digits));
  return `${value < 0 ? '-' : ''}${shown} ${BYTE_UNITS[unit]}`;
}

function number(value: number): string {
  return Math.abs(value) >= 10_000 ? compact.format(value) : plain.format(value);
}

/**
 * A metric value short enough for a card: bytes and durations in their own units (the OpenTelemetry unit codes
 * `By`, `ms` and `s`), large numbers abbreviated (216.01M), and any other unit written after the number, without
 * the braces of an annotation like `{connections}`.
 */
export function formatMetricValue(value: number, unit: string | null | undefined): string {
  if (unit === 'By') return bytes(value);
  if (unit === 'ms') return formatDuration(value);
  if (unit === 's') return formatDuration(value * 1000);
  const label = (unit ?? '').replace(/^\{(.*)\}$/, '$1').trim();
  return label && label !== '1' ? `${number(value)} ${label}` : number(value);
}
