import type { DashboardVisibility, WidgetConfig, WidgetPosition, WidgetType } from '../../../../../shared/dashboard-definition.js';

/** Who asks, and in which project. */
export interface Viewer {
  projectId: string;
  userId: string;
}

/** A dashboard as the list of dashboards shows it. */
export interface DashboardSummary {
  id: string;
  name: string;
  description: string;
  visibility: DashboardVisibility;
  /** Whether the viewer owns it, and so may change who sees it. */
  isOwner: boolean;
  widgetCount: number;
  updatedAt: Date;
}

export interface WidgetView {
  id: string;
  type: WidgetType;
  title: string;
  description: string;
  config: WidgetConfig;
  position: WidgetPosition;
}

export interface DashboardView extends Omit<DashboardSummary, 'widgetCount'> {
  createdAt: Date;
  widgets: WidgetView[];
}

export interface MetricPoint {
  timestamp: Date;
  value: number | null;
}

export interface TraceRow {
  id: string;
  traceId: string;
  serviceName: string;
  name: string;
  statusCode: string;
  startTime: Date;
  durationMs: number | null;
}

export interface LogRow {
  id: string;
  timestamp: Date;
  severityNumber: string;
  severityText: string | null;
  body: string | null;
  serviceName: string;
}

export interface AlertRow {
  id: string;
  name: string;
  severity: string;
  state: string;
  lastTriggeredAt: Date | null;
}

/** The value of each drawn group in one slice of the period, oldest slice first. */
export interface SeriesPoint {
  time: Date;
  values: Record<string, number>;
}

/** What a widget draws over the period of the dashboard. */
export type WidgetData =
  | { type: 'query'; from: Date; to: Date; groups: string[]; points: SeriesPoint[] }
  | { type: 'metric_timeseries' | 'metric_stat'; points: MetricPoint[] }
  | { type: 'trace_list'; traces: TraceRow[] }
  | { type: 'log_stream'; logs: LogRow[] }
  | { type: 'alert_list'; alerts: AlertRow[] }
  | { type: 'markdown'; content: string };
