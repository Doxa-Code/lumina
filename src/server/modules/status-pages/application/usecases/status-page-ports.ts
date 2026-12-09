import type { StatusIncident } from '../../domain/status-incident.js';
import type { StatusPage } from '../../domain/status-page.js';
import type { StatusComponent } from '../dto/status-page-dto.js';

export interface StatusPageRepository {
  findByProject(projectId: string): Promise<StatusPage | null>;
  findBySlug(slug: string): Promise<StatusPage | null>;
  save(page: StatusPage): Promise<void>;
}

export interface StatusIncidentRepository {
  findById(projectId: string, id: string): Promise<StatusIncident | null>;
  /** Open incidents and those that started since `since`, the latest first. */
  listRecent(projectId: string, since: Date, limit: number): Promise<StatusIncident[]>;
  save(incident: StatusIncident): Promise<void>;
}

/** The monitors a project shows on its status page, with their uptime of the last 90 days. */
export interface StatusComponents {
  componentsOf(projectId: string): Promise<StatusComponent[]>;
}
