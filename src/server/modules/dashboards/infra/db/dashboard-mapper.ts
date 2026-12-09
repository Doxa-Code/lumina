import { WIDGET_TYPES, type DashboardVisibility, type WidgetType } from '../../../../../shared/dashboard-definition.js';
import type { DashboardSnapshot } from '../../domain/dashboard.js';
import type { WidgetSnapshot } from '../../domain/widget.js';
import type { dashboardsExtended, dashboardWidgetsExtended } from './schema.js';

type DashboardRow = typeof dashboardsExtended.$inferSelect;
type WidgetRow = typeof dashboardWidgetsExtended.$inferSelect;

const isWidgetType = (type: string): type is WidgetType => (WIDGET_TYPES as readonly string[]).includes(type);

/** `public` came from before the dashboards module and never meant a link open to anyone: it opens to the team. */
const visibilityOf = (stored: string): DashboardVisibility => (stored === 'private' ? 'private' : 'team');

/**
 * A widget of a type the dashboards no longer draw (the old gauge, heatmap or service map, which only answered
 * "not implemented") is left out, so the dashboard opens without it.
 */
function widgetOf(row: WidgetRow): WidgetSnapshot[] {
  if (!isWidgetType(row.type)) return [];
  return [{ id: row.id, type: row.type, title: row.title, description: row.description ?? '', config: row.config, position: row.position }];
}

export function snapshotOf(row: DashboardRow, widgets: readonly WidgetRow[]): DashboardSnapshot {
  return {
    id: row.id,
    projectId: row.projectId,
    ownerId: row.createdBy,
    name: row.name,
    description: row.description ?? '',
    visibility: visibilityOf(row.visibility),
    widgets: widgets.flatMap(widgetOf),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function dashboardRowOf(snapshot: DashboardSnapshot) {
  const { id, projectId, ownerId, name, description, visibility, createdAt, updatedAt } = snapshot;
  return { id, projectId, createdBy: ownerId, name, description, visibility, createdAt, updatedAt };
}

export function widgetRowOf(dashboardId: string, widget: WidgetSnapshot) {
  const { id, type, title, description, config, position } = widget;
  return { id, dashboardId, type, title, description, config, position };
}
