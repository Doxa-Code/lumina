import { z } from 'zod';
import { alertQuerySchema } from './alert-definition.js';

/**
 * What a widget draws. `query` charts a query of traces, logs or metrics (the same query an alert reads); the
 * others read fixed telemetry or show text.
 */
export const WIDGET_TYPES = ['query', 'metric_timeseries', 'metric_stat', 'trace_list', 'log_stream', 'alert_list', 'markdown'] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

/** How a query widget draws its series. */
export const QUERY_CHARTS = ['line', 'area', 'bar'] as const;
export type QueryChart = (typeof QUERY_CHARTS)[number];

/** Who sees a dashboard: only its owner, or every member of the project. */
export const DASHBOARD_VISIBILITIES = ['private', 'team'] as const;
export type DashboardVisibility = (typeof DASHBOARD_VISIBILITIES)[number];

/** The periods a dashboard can show, ending now. */
export const DASHBOARD_RANGES = ['15m', '1h', '6h', '12h', '24h', '7d', '30d'] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const DEFAULT_DASHBOARD_RANGE: DashboardRange = '24h';

const RANGE_MINUTES: Readonly<Record<DashboardRange, number>> = {
  '15m': 15,
  '1h': 60,
  '6h': 360,
  '12h': 720,
  '24h': 1440,
  '7d': 7 * 1440,
  '30d': 30 * 1440,
};

/** The period of a range that ends at `now`. */
export function periodOfRange(range: DashboardRange, now: Date): { from: Date; to: Date } {
  return { from: new Date(now.getTime() - RANGE_MINUTES[range] * 60_000), to: now };
}

export const DASHBOARD_NAME_MAX_LENGTH = 255;

/** Where a widget sits on the dashboard grid, in grid units. */
export const widgetPositionSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
export type WidgetPosition = z.infer<typeof widgetPositionSchema>;

/**
 * The settings of a widget. Each type reads its own keys; a query widget keeps its query and its chart here, so
 * those two are checked whenever they come.
 */
export const widgetConfigSchema = z
  .object({ query: alertQuerySchema.optional(), chart: z.enum(QUERY_CHARTS).optional() })
  .passthrough();
export type WidgetConfig = z.infer<typeof widgetConfigSchema>;

const dashboardIdSchema = z.string().uuid();
const widgetTitleSchema = z.string().trim().max(255);
const descriptionSchema = z.string().trim().max(1000);

export const createDashboardSchema = z.object({
  name: z.string().trim().min(1).max(DASHBOARD_NAME_MAX_LENGTH),
  description: descriptionSchema.default(''),
});

export const describeDashboardSchema = createDashboardSchema.extend({ id: dashboardIdSchema });

export const changeDashboardVisibilitySchema = z.object({ id: dashboardIdSchema, visibility: z.enum(DASHBOARD_VISIBILITIES) });

export const duplicateDashboardSchema = z.object({ id: dashboardIdSchema, name: createDashboardSchema.shape.name });

export const dashboardIdInputSchema = z.object({ id: dashboardIdSchema });

export const addWidgetSchema = z.object({
  dashboardId: dashboardIdSchema,
  type: z.enum(WIDGET_TYPES),
  title: widgetTitleSchema.default(''),
  description: descriptionSchema.default(''),
  config: widgetConfigSchema,
  position: widgetPositionSchema,
});

export const changeWidgetSchema = z.object({
  dashboardId: dashboardIdSchema,
  widgetId: z.string().uuid(),
  title: widgetTitleSchema.optional(),
  description: descriptionSchema.optional(),
  config: widgetConfigSchema.optional(),
});

export const widgetRefSchema = z.object({ dashboardId: dashboardIdSchema, widgetId: z.string().uuid() });

export const arrangeWidgetsSchema = z.object({
  dashboardId: dashboardIdSchema,
  widgets: z.array(z.object({ id: z.string().uuid(), position: widgetPositionSchema })).max(200),
});

export const readWidgetDataSchema = widgetRefSchema.extend({ range: z.enum(DASHBOARD_RANGES).default(DEFAULT_DASHBOARD_RANGE) });

export type AddWidgetInput = z.infer<typeof addWidgetSchema>;
export type ChangeWidgetInput = z.infer<typeof changeWidgetSchema>;
export type ArrangeWidgetsInput = z.infer<typeof arrangeWidgetsSchema>;
