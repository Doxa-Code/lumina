import { assessDeploymentImpact } from '../../domain/deployment-impact.js';
import type { DeploymentWithImpact } from '../dto/deployment-dto.js';
import type { DeploymentRepository } from './deployment-repository.js';
import type { DeploymentTelemetry } from './deployment-telemetry.js';

/** The hour before a deployment is compared with the hour after it. */
const WINDOW_MS = 60 * 60 * 1000;
const DEPLOYMENTS_LIMIT = 30;
const NEW_ERROR_GROUPS_LIMIT = 5;

/** The recent deployments, each with what changed after it: the answer to "did it start after the deploy?". */
export class ListDeployments {
  constructor(
    private readonly deployments: DeploymentRepository,
    private readonly telemetry: DeploymentTelemetry,
  ) {}

  async execute(input: { projectId: string }): Promise<DeploymentWithImpact[]> {
    const deployments = await this.deployments.list(input.projectId, DEPLOYMENTS_LIMIT);
    return Promise.all(
      deployments.map(async (deployment) => {
        const snapshot = deployment.snapshot();
        const at = snapshot.deployedAt;
        const before = new Date(at.getTime() - WINDOW_MS);
        const after = new Date(at.getTime() + WINDOW_MS);
        const [countsBefore, countsAfter, newErrorGroups] = await Promise.all([
          this.telemetry.requestCounts(input.projectId, snapshot.serviceName, before, at),
          this.telemetry.requestCounts(input.projectId, snapshot.serviceName, at, after),
          this.telemetry.errorGroupsFirstSeen(input.projectId, snapshot.serviceName, at, after, NEW_ERROR_GROUPS_LIMIT),
        ]);
        return { ...snapshot, impact: assessDeploymentImpact(countsBefore, countsAfter), newErrorGroups };
      }),
    );
  }
}
