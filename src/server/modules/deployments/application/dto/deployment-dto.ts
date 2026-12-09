import type { DeploymentImpact } from '../../domain/deployment-impact.js';
import type { DeploymentSnapshot } from '../../domain/deployment.js';

export interface ReportDeploymentInput {
  projectId: string;
  serviceName: string;
  version: string;
  commitSha?: string | null;
  description?: string | null;
  environment?: string | null;
  /** Default: now. */
  deployedAt?: Date;
}

/** A version of a service the telemetry carried, and when it first did. */
export interface SeenVersion {
  serviceName: string;
  version: string;
  firstSeenAt: Date;
}

export interface NewErrorGroup {
  id: string;
  title: string;
  firstSeenAt: Date;
}

export type DeploymentOutput = DeploymentSnapshot;

export interface DeploymentWithImpact extends DeploymentSnapshot {
  impact: DeploymentImpact;
  /** Error groups of the service that first appeared in the hour after the deployment. */
  newErrorGroups: NewErrorGroup[];
}
