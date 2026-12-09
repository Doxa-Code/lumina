import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { DashboardRepository } from '../../application/usecases/dashboard-repository.js';
import { Dashboard } from '../../domain/dashboard.js';
import { dashboardRowOf, snapshotOf, widgetRowOf } from './dashboard-mapper.js';
import { dashboardsExtended, dashboardWidgetsExtended } from './schema.js';

export class DrizzleDashboardRepository implements DashboardRepository {
  constructor(private readonly db: Database) {}

  async allOf(projectId: string): Promise<Dashboard[]> {
    const rows = await this.db
      .select()
      .from(dashboardsExtended)
      .where(eq(dashboardsExtended.projectId, projectId))
      .orderBy(desc(dashboardsExtended.updatedAt));
    return this.withWidgets(rows);
  }

  async findById(projectId: string, id: string): Promise<Dashboard | null> {
    const rows = await this.db
      .select()
      .from(dashboardsExtended)
      .where(and(eq(dashboardsExtended.projectId, projectId), eq(dashboardsExtended.id, id)));
    const [dashboard] = await this.withWidgets(rows);
    return dashboard ?? null;
  }

  async save(dashboard: Dashboard): Promise<void> {
    const snapshot = dashboard.toSnapshot();
    const row = dashboardRowOf(snapshot);
    const widgets = snapshot.widgets.map((widget) => widgetRowOf(snapshot.id, widget));

    // The widgets go after their dashboard (they reference it); a widget the dashboard no longer has is deleted.
    const { createdBy, name, description, visibility, updatedAt } = row;
    await this.db
      .insert(dashboardsExtended)
      .values(row)
      .onConflictDoUpdate({ target: dashboardsExtended.id, set: { createdBy, name, description, visibility, updatedAt } });

    const kept = widgets.map((widget) => widget.id);
    const gone = kept.length > 0 ? notInArray(dashboardWidgetsExtended.id, kept) : sql`true`;
    await this.db.delete(dashboardWidgetsExtended).where(and(eq(dashboardWidgetsExtended.dashboardId, snapshot.id), gone));

    if (widgets.length === 0) return;
    await this.db
      .insert(dashboardWidgetsExtended)
      .values(widgets)
      .onConflictDoUpdate({
        target: dashboardWidgetsExtended.id,
        set: {
          title: sql`excluded.title`,
          description: sql`excluded.description`,
          config: sql`excluded.config`,
          position: sql`excluded.position`,
        },
      });
  }

  async remove(projectId: string, id: string): Promise<void> {
    await this.db.delete(dashboardsExtended).where(and(eq(dashboardsExtended.projectId, projectId), eq(dashboardsExtended.id, id)));
  }

  private async withWidgets(rows: Array<typeof dashboardsExtended.$inferSelect>): Promise<Dashboard[]> {
    if (rows.length === 0) return [];
    const widgets = await this.db
      .select()
      .from(dashboardWidgetsExtended)
      .where(inArray(dashboardWidgetsExtended.dashboardId, rows.map((row) => row.id)))
      .orderBy(asc(dashboardWidgetsExtended.createdAt), asc(dashboardWidgetsExtended.id));
    return rows.map((row) => Dashboard.restore(snapshotOf(row, widgets.filter((widget) => widget.dashboardId === row.id))));
  }
}
