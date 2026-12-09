import type { RequestCounts } from '../../domain/deployment-impact.js';
import type { NewErrorGroup } from '../dto/deployment-dto.js';

/** What the telemetry says around a deployment. */
export interface DeploymentTelemetry {
  /** Requests (root spans) of the service in the window. */
  requestCounts(projectId: string, serviceName: string, from: Date, to: Date): Promise<RequestCounts>;
  /** Error groups of the service first seen in the window. */
  errorGroupsFirstSeen(projectId: string, serviceName: string, from: Date, to: Date, limit: number): Promise<NewErrorGroup[]>;
}
