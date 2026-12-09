import type { Choice } from '../../components/ui/choice-select';

/** What the monitor dialog edits, as text where the user types numbers. */
export interface MonitorDraft {
  name: string;
  url: string;
  expectedStatusMin: string;
  expectedStatusMax: string;
  intervalMinutes: '1' | '5' | '10' | '30' | '60';
  timeoutSeconds: string;
  shownOnStatusPage: boolean;
  notificationChannelIds: string[];
}

export const INTERVAL_CHOICES: ReadonlyArray<Choice<MonitorDraft['intervalMinutes']>> = [
  { value: '1', label: 'Every minute' },
  { value: '5', label: 'Every 5 minutes' },
  { value: '10', label: 'Every 10 minutes' },
  { value: '30', label: 'Every 30 minutes' },
  { value: '60', label: 'Every hour' },
];

export const EMPTY_MONITOR: MonitorDraft = {
  name: '',
  url: 'https://',
  expectedStatusMin: '200',
  expectedStatusMax: '399',
  intervalMinutes: '1',
  timeoutSeconds: '10',
  shownOnStatusPage: true,
  notificationChannelIds: [],
};

interface MonitorSettings {
  name: string;
  url: string;
  expectedStatusMin: number;
  expectedStatusMax: number;
  intervalSeconds: number;
  timeoutMs: number;
  shownOnStatusPage: boolean;
  notificationChannelIds: string[];
}

export function settingsOf(draft: MonitorDraft): MonitorSettings {
  return {
    name: draft.name,
    url: draft.url.trim(),
    expectedStatusMin: Number(draft.expectedStatusMin),
    expectedStatusMax: Number(draft.expectedStatusMax),
    intervalSeconds: Number(draft.intervalMinutes) * 60,
    timeoutMs: Math.round(Number(draft.timeoutSeconds) * 1000),
    shownOnStatusPage: draft.shownOnStatusPage,
    notificationChannelIds: draft.notificationChannelIds,
  };
}

const INTERVALS = INTERVAL_CHOICES.map((choice) => choice.value);

export function draftOf(settings: MonitorSettings): MonitorDraft {
  const minutes = String(Math.round(settings.intervalSeconds / 60));
  return {
    name: settings.name,
    url: settings.url,
    expectedStatusMin: String(settings.expectedStatusMin),
    expectedStatusMax: String(settings.expectedStatusMax),
    intervalMinutes: INTERVALS.find((interval) => interval === minutes) ?? '1',
    timeoutSeconds: String(settings.timeoutMs / 1000),
    shownOnStatusPage: settings.shownOnStatusPage,
    notificationChannelIds: [...settings.notificationChannelIds],
  };
}
