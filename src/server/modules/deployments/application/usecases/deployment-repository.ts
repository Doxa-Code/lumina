import type { Deployment } from '../../domain/deployment.js';

export interface DeploymentRepository {
  findByVersion(projectId: string, serviceName: string, version: string): Promise<Deployment | null>;
  save(deployment: Deployment): Promise<void>;
  /** The most recent deployments first. */
  list(projectId: string, limit: number): Promise<Deployment[]>;
}
