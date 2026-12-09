import type { AlertQueryDefinition } from '../../../shared/alert-definition';
import type { QueryChart } from '../../../shared/dashboard-definition';
import type { WidgetConfig } from './widget-content';

export function newQueryWidgetConfig(): { query: AlertQueryDefinition; chart: QueryChart } {
  return { query: { dataset: 'traces', filters: [], calculation: { operator: 'count', field: null }, groupBy: [] }, chart: 'line' };
}

export const queryOf = (config: WidgetConfig): AlertQueryDefinition => config.query ?? newQueryWidgetConfig().query;

export const queryChartOf = (config: WidgetConfig): QueryChart => config.chart ?? 'line';
