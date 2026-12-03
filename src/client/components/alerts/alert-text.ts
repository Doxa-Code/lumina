import type { AlertDetails } from './alert-form';

const DASH = '—';

/** The alert's condition and threshold in one line, e.g. "Above 100". */
export function thresholdTextOf(alert: Pick<AlertDetails, 'conditionType' | 'threshold'>): string {
  const { value, duration } = alert.threshold;
  const shown = typeof value === 'number' || typeof value === 'string' ? String(value) : DASH;

  switch (alert.conditionType) {
    case 'above':
      return `Above ${shown}`;
    case 'below':
      return `Below ${shown}`;
    case 'change_percent':
      return `Change over ${shown}%`;
    case 'anomaly':
      return 'Anomaly';
    case 'absence':
      return typeof duration === 'string' ? `No data for ${duration}` : 'No data';
  }
}

/** What the alert reads: its data source followed by the filters of its query. */
export function queryTextOf(alert: Pick<AlertDetails, 'dataSource' | 'queryConfig'>): string {
  const filters = Object.entries(alert.queryConfig)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`);

  return [alert.dataSource, ...filters].join(' · ');
}

/** The names of the channels an alert notifies, in the alert's order. A channel that no longer exists is left out. */
export function channelNamesOf(channelIds: readonly string[], channels: ReadonlyArray<{ id: string; name: string }>): string[] {
  return channelIds.flatMap((id) => {
    const channel = channels.find((candidate) => candidate.id === id);
    return channel ? [channel.name] : [];
  });
}
