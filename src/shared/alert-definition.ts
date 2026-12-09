import { z } from 'zod';

/** The telemetry an alert query reads. */
export const ALERT_DATASETS = ['traces', 'logs', 'metrics'] as const;
export type AlertDataset = (typeof ALERT_DATASETS)[number];

/** How a calculation folds the matching events of a group into one number. */
export const CALCULATION_OPERATORS = ['count', 'avg', 'sum', 'min', 'max', 'p50', 'p95', 'p99'] as const;
export type CalculationOperator = (typeof CALCULATION_OPERATORS)[number];

export const FILTER_OPERATORS = ['=', '!=', '>', '>=', '<', '<=', 'contains', 'not_contains', 'starts_with', 'ends_with'] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

export const THRESHOLD_OPERATORS = ['>', '>=', '<', '<=', '=', '!='] as const;
export type ThresholdOperator = (typeof THRESHOLD_OPERATORS)[number];

export const ALERT_SEVERITIES = ['info', 'warning', 'critical'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

/** The columns each dataset has, and the ones a calculation other than count can fold. */
export const DATASET_FIELDS: Readonly<Record<AlertDataset, { columns: readonly string[]; numeric: readonly string[] }>> = {
  traces: { columns: ['serviceName', 'name', 'kind', 'statusCode', 'durationMs', 'traceId'], numeric: ['durationMs'] },
  logs: { columns: ['serviceName', 'severityText', 'severityNumber', 'body', 'traceId'], numeric: ['severityNumber'] },
  metrics: { columns: ['serviceName', 'metricName', 'metricType', 'value'], numeric: ['value'] },
};

/** A field written `@key` reads the attribute `key` of the event (or of its resource). */
export const ATTRIBUTE_PREFIX = '@';
const ATTRIBUTE_FIELD = /^@[A-Za-z0-9_.:/-]{1,200}$/;

export const isAttributeField = (field: string) => ATTRIBUTE_FIELD.test(field);

/** The longest window and the slowest frequency an alert can have: one day, in minutes. */
export const MAX_ALERT_MINUTES = 24 * 60;

/** The window choices the alert form offers, in minutes. */
export const ALERT_WINDOW_OPTIONS = [5, 15, 30, 60, 180, 360, 720, 1440] as const;
/** The frequency choices the alert form offers, in minutes. */
export const ALERT_FREQUENCY_OPTIONS = [1, 5, 10, 15, 30, 60, 180, 360, 720, 1440] as const;

/** How many of the latest checks the alert page shows. */
export const LATEST_CHECKS_SHOWN = 6;

const fieldSchema = z.string().trim().min(1).max(255);

export const alertQuerySchema = z.object({
  dataset: z.enum(ALERT_DATASETS),
  filters: z
    .array(z.object({ field: fieldSchema, operator: z.enum(FILTER_OPERATORS), value: z.string().max(1000) }))
    .max(20)
    .default([]),
  calculation: z.object({
    operator: z.enum(CALCULATION_OPERATORS),
    /** Count needs no field; every other calculation folds a numeric field. */
    field: fieldSchema.nullable().default(null),
  }),
  groupBy: z.array(fieldSchema).max(3).default([]),
});

export const alertDefinitionSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(1000).default(''),
  query: alertQuerySchema,
  threshold: z.object({ operator: z.enum(THRESHOLD_OPERATORS), value: z.number().finite() }),
  windowMinutes: z.number().int(),
  frequencyMinutes: z.number().int(),
  channelIds: z.array(z.string().uuid()).max(20).default([]),
  severity: z.enum(ALERT_SEVERITIES).default('warning'),
});

export const checkAlertSchema = z.object({ definition: alertDefinitionSchema });
export const saveAlertSchema = z.object({ id: z.string().uuid().nullable().default(null), definition: alertDefinitionSchema });
export const getAlertSchema = z.object({ id: z.string().uuid() });

export type AlertQueryInput = z.input<typeof alertQuerySchema>;
export type AlertQueryDefinition = z.infer<typeof alertQuerySchema>;
export type AlertDefinition = z.infer<typeof alertDefinitionSchema>;
export type AlertDefinitionInput = z.input<typeof alertDefinitionSchema>;
export type QueryFilter = AlertQueryDefinition['filters'][number];
export type Calculation = AlertQueryDefinition['calculation'];
export type AlertThreshold = AlertDefinition['threshold'];

/** The calculation as the alert page writes it, e.g. `MAX(@billedDuration)` or `COUNT`. */
export function calculationTextOf(calculation: Calculation): string {
  const operator = calculation.operator.toUpperCase();
  return calculation.operator === 'count' || !calculation.field ? operator : `${operator}(${calculation.field})`;
}

/** The threshold as the alert page writes it, e.g. `> 0`. */
export function thresholdTextOf(threshold: AlertThreshold): string {
  return `${threshold.operator} ${threshold.value}`;
}
