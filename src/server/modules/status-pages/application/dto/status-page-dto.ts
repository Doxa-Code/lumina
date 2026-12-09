import type { OverallStatus } from '../../domain/overall-status.js';
import type { IncidentImpact, IncidentStatus, StatusIncidentSnapshot } from '../../domain/status-incident.js';
import type { StatusPageSettings, StatusPageSnapshot } from '../../domain/status-page.js';

export type StatusPageOutput = StatusPageSnapshot;
export type SaveStatusPageInput = StatusPageSettings & { projectId: string };
export type StatusIncidentOutput = StatusIncidentSnapshot;

export interface OpenIncidentInput {
  projectId: string;
  title: string;
  impact: IncidentImpact;
  message: string;
}

export interface PostIncidentUpdateInput {
  projectId: string;
  incidentId: string;
  status: IncidentStatus;
  message: string;
}

/** A monitor shown on the status page, as the public reads it: no URL, no internals. */
export interface StatusComponent {
  name: string;
  state: 'pending' | 'up' | 'down';
  uptime: number | null;
  dailyUptime: Array<{ day: string; uptime: number | null }>;
}

export interface PublicStatus {
  title: string;
  description: string | null;
  overall: OverallStatus;
  components: StatusComponent[];
  /** Open incidents first, then the ones resolved in the last 14 days. */
  incidents: Array<Omit<StatusIncidentSnapshot, 'projectId'>>;
}
