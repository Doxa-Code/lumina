export type UptimeTone = 'none' | 'good' | 'warning' | 'bad';

/** The color of a day bar: green at 99.9% or more, yellow from 95%, red below, grey without checks. */
export function uptimeTone(uptime: number | null): UptimeTone {
  if (uptime === null) return 'none';
  if (uptime >= 0.999) return 'good';
  if (uptime >= 0.95) return 'warning';
  return 'bad';
}

export function formatUptime(uptime: number | null): string {
  if (uptime === null) return 'No data';
  const percent = uptime * 100;
  return `${percent === 100 ? '100' : percent.toFixed(2)}%`;
}

export const UPTIME_STATE_LABEL = { pending: 'Pending', up: 'Up', down: 'Down' } as const;
