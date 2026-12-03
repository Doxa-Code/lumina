import { z } from 'zod';
import type { RouterOutputs } from '../../lib/trpc';

/** A widget as its dashboard holds it. */
export type DashboardWidget = NonNullable<RouterOutputs['dashboards']['get']>['widgets'][number];
export type WidgetType = DashboardWidget['type'];
/** A widget's settings: each widget type reads its own keys. */
export type WidgetConfig = DashboardWidget['config'];

const metricPointSchema = z.object({ timestamp: z.string(), value: z.number().nullable() });
const traceSchema = z.object({
  id: z.string(),
  traceId: z.string(),
  serviceName: z.string(),
  name: z.string(),
  statusCode: z.string(),
  startTime: z.string(),
  durationMs: z.number().nullable(),
});
const logSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  severityNumber: z.string(),
  severityText: z.string().nullable(),
  body: z.string().nullable(),
  serviceName: z.string(),
});
const alertSchema = z.object({
  id: z.string(),
  name: z.string(),
  severity: z.string(),
  state: z.string(),
  lastTriggeredAt: z.string().nullish(),
});
const markdownSchema = z.object({ content: z.string().nullish() });

export type MetricPoint = z.infer<typeof metricPointSchema>;
export type TraceRow = z.infer<typeof traceSchema>;
export type LogRow = z.infer<typeof logSchema>;
export type AlertRow = z.infer<typeof alertSchema>;

/**
 * What a widget draws. The API answers the data of every widget type through one procedure, so the
 * shape is checked here before a widget reads it.
 */
export type WidgetContent =
  | { kind: 'metric_timeseries'; points: MetricPoint[]; chartType: 'line' | 'area' }
  | { kind: 'metric_stat'; points: MetricPoint[]; unit: string; format: string | null }
  | { kind: 'trace_list'; traces: TraceRow[] }
  | { kind: 'log_stream'; logs: LogRow[] }
  | { kind: 'alert_list'; alerts: AlertRow[] }
  | { kind: 'markdown'; content: string }
  /** The dashboard has no widget to draw this type yet. */
  | { kind: 'not_implemented' }
  /** The data does not have the shape the widget type draws. */
  | { kind: 'unexpected' };

const UNEXPECTED: WidgetContent = { kind: 'unexpected' };

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function widgetContentOf(widget: Pick<DashboardWidget, 'type' | 'config'>, data: unknown): WidgetContent {
  const { type, config } = widget;

  switch (type) {
    case 'metric_timeseries': {
      const points = z.array(metricPointSchema).safeParse(data);
      if (!points.success) return UNEXPECTED;
      return { kind: type, points: points.data, chartType: config.chartType === 'area' ? 'area' : 'line' };
    }
    case 'metric_stat': {
      const points = z.array(metricPointSchema).safeParse(data);
      if (!points.success) return UNEXPECTED;
      return { kind: type, points: points.data, unit: textOf(config.unit), format: textOf(config.format) || null };
    }
    case 'trace_list': {
      const traces = z.array(traceSchema).safeParse(data);
      return traces.success ? { kind: type, traces: traces.data } : UNEXPECTED;
    }
    case 'log_stream': {
      const logs = z.array(logSchema).safeParse(data);
      return logs.success ? { kind: type, logs: logs.data } : UNEXPECTED;
    }
    case 'alert_list': {
      const alerts = z.array(alertSchema).safeParse(data);
      return alerts.success ? { kind: type, alerts: alerts.data } : UNEXPECTED;
    }
    case 'markdown': {
      const markdown = markdownSchema.safeParse(data);
      if (!markdown.success) return UNEXPECTED;
      return { kind: type, content: markdown.data.content || textOf(config.content) };
    }
    default:
      return { kind: 'not_implemented' };
  }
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
