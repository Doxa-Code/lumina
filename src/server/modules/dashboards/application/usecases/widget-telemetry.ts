import type { AlertQueryDefinition } from '../../../../../shared/alert-definition.js';
import type { AlertRow, LogRow, MetricPoint, SeriesPoint, TraceRow } from '../dto/dashboard-dto.js';

export interface Period {
  from: Date;
  to: Date;
}

/** The fixed telemetry the widgets other than the query widget read. */
export interface WidgetTelemetry {
  /** The points of a metric inside the period, oldest first. */
  metricPoints(projectId: string, metricName: string, period: Period): Promise<MetricPoint[]>;
  /** The latest root spans inside the period, newest first. */
  recentTraces(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<TraceRow[]>;
  /** The latest logs inside the period, newest first. */
  recentLogs(projectId: string, criteria: { serviceName: string | null; limit: number }, period: Period): Promise<LogRow[]>;
  /** The alerts of the project, the latest triggered first. */
  latestAlerts(projectId: string, limit: number): Promise<AlertRow[]>;
}

/** Runs the query of a query widget over a period. */
export interface QuerySeries {
  /** The calculation of the largest groups in each slice of the period, oldest slice first. */
  series(projectId: string, query: AlertQueryDefinition, period: Period): Promise<SeriesPoint[]>;
}
