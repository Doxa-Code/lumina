import type { RouterInputs, RouterOutputs } from '../../lib/trpc';

/** An alert as the list shows it. */
export type AlertSummary = RouterOutputs['alerts']['list'][number];
/** An alert with everything it holds, as its own page shows it. */
export type AlertDetails = RouterOutputs['alerts']['get'];
export type AlertState = AlertSummary['state'];
export type AlertSeverity = AlertSummary['severity'];
export type AlertDataSource = AlertSummary['dataSource'];
export type AlertConditionType = AlertSummary['conditionType'];
export type NewAlert = RouterInputs['alerts']['create'];
export type AlertChanges = RouterInputs['alerts']['update'];

/** What the form needs from an alert to edit it. */
export type EditableAlert = Pick<
  AlertDetails,
  'id' | 'name' | 'description' | 'dataSource' | 'queryConfig' | 'conditionType' | 'threshold' | 'severity' | 'notificationChannelIds' | 'enabled'
>;

export interface AlertForm {
  name: string;
  description: string;
  dataSource: AlertDataSource;
  metricName: string;
  serviceName: string;
  conditionType: AlertConditionType;
  thresholdValue: number;
  severity: AlertSeverity;
  /** The form notifies a single channel; empty when none was chosen. */
  channelId: string;
  enabled: boolean;
}

export interface Option<Value extends string> {
  value: Value;
  label: string;
}

export const DATA_SOURCE_OPTIONS: ReadonlyArray<Option<AlertDataSource>> = [
  { value: 'trace', label: 'Traces (Latency, Errors)' },
  { value: 'metric', label: 'Metrics' },
  { value: 'log', label: 'Logs' },
  { value: 'error', label: 'Error Groups' },
];

export const CONDITION_OPTIONS: ReadonlyArray<Option<AlertConditionType>> = [
  { value: 'above', label: 'Above threshold' },
  { value: 'below', label: 'Below threshold' },
  { value: 'change_percent', label: 'Change % from baseline' },
  { value: 'anomaly', label: 'Anomaly detected' },
  { value: 'absence', label: 'Data absent' },
];

export const SEVERITY_OPTIONS: ReadonlyArray<Option<AlertSeverity>> = [
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

export const EMPTY_ALERT_FORM: AlertForm = {
  name: '',
  description: '',
  dataSource: 'trace',
  metricName: '',
  serviceName: '',
  conditionType: 'above',
  thresholdValue: 100,
  severity: 'warning',
  channelId: '',
  enabled: true,
};

/** How long the condition must hold, for alerts created in the form (the form has no field for it). */
const DEFAULT_DURATION = '5m';

/** A select reports its choice as text: this finds the option with that value, or null when there is none. */
export function optionValueOf<Value extends string>(options: ReadonlyArray<Option<Value>>, value: string): Value | null {
  return options.find((option) => option.value === value)?.value ?? null;
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

function numberOf(value: unknown): number {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : 0;
}

/** What the API receives to create the alert the form describes. */
export function newAlertOf(form: AlertForm): NewAlert {
  return {
    name: form.name,
    description: form.description || undefined,
    dataSource: form.dataSource,
    queryConfig: {
      metricName: form.metricName || undefined,
      serviceName: form.serviceName || undefined,
    },
    conditionType: form.conditionType,
    threshold: { value: form.thresholdValue, duration: DEFAULT_DURATION },
    severity: form.severity,
    notificationChannelIds: form.channelId ? [form.channelId] : [],
    enabled: form.enabled,
  };
}

/** The form that edits an alert, filled from what the alert holds. */
export function alertFormOf(alert: EditableAlert): AlertForm {
  return {
    name: alert.name,
    description: alert.description ?? '',
    dataSource: alert.dataSource,
    metricName: textOf(alert.queryConfig.metricName),
    serviceName: textOf(alert.queryConfig.serviceName),
    conditionType: alert.conditionType,
    thresholdValue: numberOf(alert.threshold.value),
    severity: alert.severity,
    channelId: alert.notificationChannelIds[0] ?? '',
    enabled: alert.enabled,
  };
}

/**
 * What the API receives to change `alert` into what the form describes. Query and threshold keys the form
 * does not show are kept, and so are the alert's channels while the form still shows the first of them.
 * The data source and the enabled flag are left out: the API does not change them here.
 */
export function alertChangesOf(alert: EditableAlert, form: AlertForm): AlertChanges {
  const shownChannelId = alert.notificationChannelIds[0] ?? '';

  return {
    id: alert.id,
    name: form.name,
    description: form.description,
    queryConfig: {
      ...alert.queryConfig,
      metricName: form.metricName || undefined,
      serviceName: form.serviceName || undefined,
    },
    conditionType: form.conditionType,
    threshold: { ...alert.threshold, value: form.thresholdValue },
    severity: form.severity,
    ...(form.channelId !== shownChannelId && { notificationChannelIds: form.channelId ? [form.channelId] : [] }),
  };
}
