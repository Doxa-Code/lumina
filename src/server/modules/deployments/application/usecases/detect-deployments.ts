import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { Deployment } from '../../domain/deployment.js';
import type { SeenVersion } from '../dto/deployment-dto.js';
import type { DeploymentRepository } from './deployment-repository.js';

/** A span as ingested: the service and version that sent it, and when. */
export interface IngestedSpan {
  serviceName: string;
  serviceVersion?: string | null;
  startTime: Date;
}

/** The versions a batch of spans carried, each with its earliest span. Spans without a version tell nothing. */
export function firstSeenVersions(spans: readonly IngestedSpan[]): SeenVersion[] {
  const seen = new Map<string, SeenVersion>();
  for (const { serviceName, serviceVersion, startTime } of spans) {
    if (!serviceVersion) continue;
    const key = JSON.stringify([serviceName, serviceVersion]);
    const known = seen.get(key);
    if (!known || startTime < known.firstSeenAt) seen.set(key, { serviceName, version: serviceVersion, firstSeenAt: startTime });
  }
  return [...seen.values()];
}

/**
 * Called on every batch of spans: a service.version never seen is a deployment nobody reported. The versions
 * already known are remembered, so the batches of a known version do not reach the database.
 */
export class DetectDeployments {
  private readonly known = new Set<string>();

  constructor(
    private readonly deployments: DeploymentRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(projectId: string, seen: readonly SeenVersion[]): Promise<void> {
    for (const { serviceName, version, firstSeenAt } of seen) {
      const key = JSON.stringify([projectId, serviceName, version]);
      if (this.known.has(key)) continue;
      if (!(await this.deployments.findByVersion(projectId, serviceName, version))) {
        await this.deployments.save(Deployment.detect(this.ids.next(), projectId, serviceName, version, firstSeenAt));
      }
      this.known.add(key);
    }
  }
}
