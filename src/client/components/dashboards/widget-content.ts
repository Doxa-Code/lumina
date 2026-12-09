import type { RouterOutputs } from '../../lib/trpc';

export type DashboardView = RouterOutputs['dashboards']['get'];
export type DashboardSummary = RouterOutputs['dashboards']['list'][number];
/** A widget as its dashboard holds it. */
export type DashboardWidget = DashboardView['widgets'][number];
export type WidgetType = DashboardWidget['type'];
/** A widget's settings: each widget type reads its own keys. */
export type WidgetConfig = DashboardWidget['config'];
/** What a widget draws over the period of the dashboard. */
export type WidgetData = RouterOutputs['dashboards']['widgetData'];
export type QueryWidgetData = Extract<WidgetData, { type: 'query' }>;

/** The server answers both metric widgets with one shape, typed by the pair, so the pair picks it out. */
export type MetricPoint = Extract<WidgetData, { type: 'metric_timeseries' | 'metric_stat' }>['points'][number];
export type TraceRow = Extract<WidgetData, { type: 'trace_list' }>['traces'][number];
export type LogRow = Extract<WidgetData, { type: 'log_stream' }>['logs'][number];
export type AlertRow = Extract<WidgetData, { type: 'alert_list' }>['alerts'][number];

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/** A metric timeseries is drawn as a line unless the widget asks for an area. */
export function metricChartOf(config: WidgetConfig): 'line' | 'area' {
  return config.chartType === 'area' ? 'area' : 'line';
}

/** The unit and the format a stat widget writes its number with. */
export function statFormatOf(config: WidgetConfig): { unit: string; format: string | null } {
  return { unit: textOf(config.unit), format: textOf(config.format) || null };
}

/** Where a widget sits on the grid, as the grid reports it. */
export interface GridItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The widgets whose place or size differs between two layouts of the grid, with their new position. */
export function movedWidgetsOf(
  before: readonly GridItem[],
  after: readonly GridItem[],
): Array<{ id: string; position: { x: number; y: number; w: number; h: number } }> {
  return after
    .filter((item) => {
      const previous = before.find((candidate) => candidate.i === item.i);
      return !previous || previous.x !== item.x || previous.y !== item.y || previous.w !== item.w || previous.h !== item.h;
    })
    .map((item) => ({ id: item.i, position: { x: item.x, y: item.y, w: item.w, h: item.h } }));
}
