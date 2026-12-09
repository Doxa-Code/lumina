import { z } from 'zod';
import { ATTRIBUTE_PREFIX, CALCULATION_OPERATORS, FILTER_OPERATORS, type AlertDataset, type AlertQueryDefinition } from './alert-definition.js';

/** A query of the query builder: what it reads, how it folds and groups it, over which range, how many rows. */
export const savedQueryConfigSchema = z.object({
  dataSource: z.enum(['traces', 'logs', 'metrics']),
  aggregation: z.enum(CALCULATION_OPERATORS),
  aggregationField: z.string(),
  groupBy: z.array(z.string()),
  filters: z.array(
    z.object({
      field: z.string(),
      operator: z.enum(FILTER_OPERATORS),
      value: z.string(),
    }),
  ),
  timeRange: z.string(),
  limit: z.number().min(1).max(10000),
});

export type SavedQueryConfig = z.infer<typeof savedQueryConfigSchema>;

/** The number each data source folds when the builder names no field. */
const DEFAULT_FIELDS: Readonly<Record<AlertDataset, string>> = { traces: 'durationMs', logs: 'severityNumber', metrics: 'value' };

/** The builder names a metric `name` and `type`; the alert query, `metricName` and `metricType`. */
const METRIC_FIELDS: Readonly<Record<string, string>> = { name: 'metricName', type: 'metricType' };
const ATTRIBUTE_FIELD = /^(attributes|resourceAttributes)\.(.+)$/;

function fieldOf(dataSource: AlertDataset, field: string): string {
  const attribute = ATTRIBUTE_FIELD.exec(field);
  if (attribute) return `${ATTRIBUTE_PREFIX}${attribute[2]}`;
  return (dataSource === 'metrics' && METRIC_FIELDS[field]) || field;
}

/** The builder's query as an alert query, which the alert query runner calculates. */
export function alertQueryOf(config: SavedQueryConfig): AlertQueryDefinition {
  const field = (name: string) => fieldOf(config.dataSource, name);
  const folded = config.aggregationField.trim() && config.aggregationField !== '*' ? field(config.aggregationField) : DEFAULT_FIELDS[config.dataSource];
  return {
    dataset: config.dataSource,
    filters: config.filters.map((filter) => ({ ...filter, field: field(filter.field) })),
    calculation: { operator: config.aggregation, field: config.aggregation === 'count' ? null : folded },
    groupBy: config.groupBy.map(field),
  };
}

/** The rows the builder shows: the group, named by the fields it was grouped by, and its value. */
export function resultRowsOf(config: SavedQueryConfig, totals: ReadonlyArray<{ group: string; value: number }>): Array<Record<string, string | number>> {
  const groupName = config.groupBy.join(' / ');
  return totals.slice(0, config.limit).map((total) => (groupName ? { [groupName]: total.group, value: total.value } : { value: total.value }));
}
