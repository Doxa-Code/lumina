import {
  alertDefinitionSchema,
  alertQuerySchema,
  MAX_ALERT_MINUTES,
  type AlertDataset,
  type AlertDefinition,
  type AlertQueryDefinition,
  type AlertThreshold,
  type CalculationOperator,
  type QueryFilter,
} from '../../../../../shared/alert-definition.js';
import type { alertsExtended } from '../../../../../infrastructure/database/schema/query.js';
import { Alert } from '../../domain/alert.js';

export type AlertRow = typeof alertsExtended.$inferSelect;
type AlertInsert = typeof alertsExtended.$inferInsert;
type StoredDataSource = AlertRow['dataSource'];
type StoredObject = Record<string, unknown>;

const thresholdSchema = alertDefinitionSchema.shape.threshold;

const DATASET_OF_SOURCE: Readonly<Record<StoredDataSource, AlertDataset>> = { trace: 'traces', error: 'traces', log: 'logs', metric: 'metrics' };
const SOURCE_OF_DATASET: Readonly<Record<AlertDataset, StoredDataSource>> = { traces: 'trace', logs: 'log', metrics: 'metric' };

const textOf = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const numberOf = (value: unknown) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : 0;
};
const equals = (field: string, value: unknown): QueryFilter[] => (textOf(value) ? [{ field, operator: '=', value: textOf(value) }] : []);

const LEGACY_PERCENTILES: Readonly<Record<string, CalculationOperator>> = { '50': 'p50', '95': 'p95', '99': 'p99' };
const LEGACY_AGGREGATIONS: readonly CalculationOperator[] = ['avg', 'sum', 'min', 'max', 'count'];

/** The query an alert of the older alerting ran, written as an alert query: the closest one where there is no exact one. */
function legacyQueryOf(source: StoredDataSource, config: StoredObject, conditionType: AlertRow['conditionType']): AlertQueryDefinition {
  const count = { operator: 'count', field: null } as const;
  const base = { dataset: DATASET_OF_SOURCE[source], groupBy: [] };
  const service = equals('serviceName', config.serviceName);

  switch (source) {
    case 'log':
      return { ...base, filters: [...service, ...equals('severityNumber', config.severityNumber)], calculation: count };
    case 'metric': {
      const aggregation = LEGACY_AGGREGATIONS.find((operator) => operator === config.aggregation) ?? 'avg';
      const calculation = aggregation === 'count' || conditionType === 'absence' ? count : { operator: aggregation, field: 'value' };
      return { ...base, filters: equals('metricName', config.metricName), calculation };
    }
    case 'error':
      return { ...base, filters: [...service, ...equals('statusCode', 'ERROR')], calculation: count };
    case 'trace': {
      // The older error rate was a percentage of failed spans; an alert query counts them instead.
      if (config.metricType === 'error_rate') return { ...base, filters: [...service, ...equals('statusCode', 'ERROR')], calculation: count };
      const latency = (config.metricType === 'latency' || config.metricType === 'p99') && conditionType !== 'absence';
      const percentile = LEGACY_PERCENTILES[textOf(config.percentile) || '99'] ?? 'p99';
      return { ...base, filters: service, calculation: latency ? { operator: percentile, field: 'durationMs' } : count };
    }
  }
}

/** The condition of the older alerting as a threshold: absence of data is a count equal to zero. */
function legacyThresholdOf(conditionType: AlertRow['conditionType'], threshold: StoredObject): AlertThreshold {
  if (conditionType === 'absence') return { operator: '=', value: 0 };
  return { operator: conditionType === 'below' ? '<' : '>', value: numberOf(threshold.value) };
}

const minutesInRange = (minutes: number) => Math.min(MAX_ALERT_MINUTES, Math.max(1, minutes));

function definitionOfRow(row: AlertRow): AlertDefinition {
  const query = alertQuerySchema.safeParse(row.queryConfig);
  const threshold = thresholdSchema.safeParse(row.threshold);
  return {
    name: row.name,
    description: row.description ?? '',
    query: query.success ? query.data : legacyQueryOf(row.dataSource, row.queryConfig, row.conditionType),
    threshold: threshold.success ? threshold.data : legacyThresholdOf(row.conditionType, row.threshold),
    windowMinutes: minutesInRange(row.windowMinutes),
    frequencyMinutes: minutesInRange(Math.ceil(row.evaluationInterval / 60)),
    channelIds: row.notificationChannelIds,
    severity: row.severity,
  };
}

/** The alert a row holds. Alerts saved by the older alerting are read as the closest alert query. */
export function alertOfRow(row: AlertRow): Alert {
  return Alert.reconstitute({
    id: row.id,
    projectId: row.projectId,
    definition: definitionOfRow(row),
    enabled: row.enabled,
    state: row.state,
    lastCheckedAt: row.lastEvaluatedAt,
    lastTriggeredAt: row.lastTriggeredAt,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/**
 * The columns that hold the alert. The data source and the condition type of the older alerting are still filled,
 * from the dataset and the threshold, because they cannot be empty and the older screens read them.
 */
export function rowOfAlert(alert: Alert) {
  const { id, projectId, definition, enabled, state, lastCheckedAt, lastTriggeredAt, createdBy, createdAt, updatedAt } = alert.snapshot();
  const below = definition.threshold.operator === '<' || definition.threshold.operator === '<=';
  return {
    id,
    projectId,
    name: definition.name,
    description: definition.description || null,
    dataSource: SOURCE_OF_DATASET[definition.query.dataset],
    queryConfig: { ...definition.query },
    conditionType: below ? 'below' : 'above',
    threshold: { ...definition.threshold },
    severity: definition.severity,
    notificationChannelIds: [...definition.channelIds],
    evaluationInterval: definition.frequencyMinutes * 60,
    windowMinutes: definition.windowMinutes,
    enabled,
    state,
    lastEvaluatedAt: lastCheckedAt,
    lastTriggeredAt,
    createdBy,
    createdAt,
    updatedAt,
  } satisfies AlertInsert;
}
