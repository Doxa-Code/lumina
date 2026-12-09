import { type Either, left, right } from '../../../../../shared/either.js';
import type { Dashboard } from '../../domain/dashboard.js';
import { DashboardNotFoundError } from '../../domain/dashboard-errors.js';
import type { DashboardSummary, DashboardView, Viewer } from '../dto/dashboard-dto.js';
import type { DashboardRepository } from './dashboard-repository.js';

/** The dashboard, when the viewer may open it; a dashboard private to someone else answers as missing. */
export async function openDashboard(dashboards: DashboardRepository, viewer: Viewer, id: string): Promise<Either<DashboardNotFoundError, Dashboard>> {
  const dashboard = await dashboards.findById(viewer.projectId, id);
  return dashboard && dashboard.isOpenTo(viewer.userId) ? right(dashboard) : left(new DashboardNotFoundError());
}

export function summaryOf(dashboard: Dashboard, viewer: Viewer): DashboardSummary {
  const { id, name, description, visibility, widgets, updatedAt } = dashboard.toSnapshot();
  return { id, name, description, visibility, isOwner: dashboard.isOwnedBy(viewer.userId), widgetCount: widgets.length, updatedAt };
}

export function viewOf(dashboard: Dashboard, viewer: Viewer): DashboardView {
  const { id, name, description, visibility, widgets, createdAt, updatedAt } = dashboard.toSnapshot();
  return { id, name, description, visibility, isOwner: dashboard.isOwnedBy(viewer.userId), createdAt, updatedAt, widgets };
}
