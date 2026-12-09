import { periodOfRange, type DashboardRange, type WidgetConfig } from '../../../../../shared/dashboard-definition.js';
import { type Either, left, right } from '../../../../../shared/either.js';
import { type DashboardNotFoundError, WidgetNotFoundError } from '../../domain/dashboard-errors.js';
import type { Widget } from '../../domain/widget.js';
import type { SeriesPoint, Viewer, WidgetData } from '../dto/dashboard-dto.js';
import type { Clock } from './clock.js';
import type { DashboardRepository } from './dashboard-repository.js';
import { openDashboard } from './open-dashboard.js';
import type { Period, QuerySeries, WidgetTelemetry } from './widget-telemetry.js';

/** How many rows a list widget shows when it does not say, and at most. */
const LIST_LIMITS = { trace_list: { fallback: 20, max: 100 }, log_stream: { fallback: 50, max: 200 }, alert_list: { fallback: 20, max: 100 } };

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function limitOf(config: WidgetConfig, limits: { fallback: number; max: number }): number {
  const asked = Number(config.limit);
  return Number.isInteger(asked) && asked > 0 ? Math.min(asked, limits.max) : limits.fallback;
}

/** The groups the series draws, in the order they first appear. */
function groupsOf(points: readonly SeriesPoint[]): string[] {
  return [...new Set(points.flatMap((point) => Object.keys(point.values)))];
}

/** What a widget of a dashboard open to the member draws over the period that ends now. */
export class ReadWidgetData {
  constructor(
    private readonly dashboards: DashboardRepository,
    private readonly telemetry: WidgetTelemetry,
    private readonly querySeries: QuerySeries,
    private readonly clock: Clock,
  ) {}

  async execute(
    viewer: Viewer,
    input: { dashboardId: string; widgetId: string; range: DashboardRange },
  ): Promise<Either<DashboardNotFoundError | WidgetNotFoundError, WidgetData>> {
    const opened = await openDashboard(this.dashboards, viewer, input.dashboardId);
    if (!opened.ok) return opened;
    const widget = opened.value.widget(input.widgetId);
    if (!widget) return left(new WidgetNotFoundError());

    return right(await this.dataOf(viewer.projectId, widget, periodOfRange(input.range, this.clock.now())));
  }

  private async dataOf(projectId: string, widget: Widget, period: Period): Promise<WidgetData> {
    const { type, config } = widget.toSnapshot();
    const serviceName = textOf(config.serviceName) || null;

    switch (type) {
      case 'query': {
        const query = widget.query();
        const points = query ? await this.querySeries.series(projectId, query, period) : [];
        return { type, from: period.from, to: period.to, groups: groupsOf(points), points };
      }
      case 'metric_timeseries':
      case 'metric_stat': {
        const metricName = textOf(config.metricName);
        return { type, points: metricName ? await this.telemetry.metricPoints(projectId, metricName, period) : [] };
      }
      case 'trace_list':
        return { type, traces: await this.telemetry.recentTraces(projectId, { serviceName, limit: limitOf(config, LIST_LIMITS[type]) }, period) };
      case 'log_stream':
        return { type, logs: await this.telemetry.recentLogs(projectId, { serviceName, limit: limitOf(config, LIST_LIMITS[type]) }, period) };
      case 'alert_list':
        return { type, alerts: await this.telemetry.latestAlerts(projectId, limitOf(config, LIST_LIMITS[type])) };
      case 'markdown':
        return { type, content: textOf(config.content) };
    }
  }
}
