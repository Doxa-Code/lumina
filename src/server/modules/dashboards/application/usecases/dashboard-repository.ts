import type { Dashboard } from '../../domain/dashboard.js';

export interface DashboardRepository {
  /** Every dashboard of the project, with its widgets, the latest changed first. */
  allOf(projectId: string): Promise<Dashboard[]>;
  /** The dashboard of the project with this id; null when the project has none. */
  findById(projectId: string, id: string): Promise<Dashboard | null>;
  /** Stores the dashboard and its widgets as they are now: widgets it no longer has are gone. */
  save(dashboard: Dashboard): Promise<void>;
  remove(projectId: string, id: string): Promise<void>;
}
