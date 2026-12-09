import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { DeploymentRepository } from '../../application/usecases/deployment-repository.js';
import { Deployment } from '../../domain/deployment.js';
import { deployments } from './schema.js';

type DeploymentRow = typeof deployments.$inferSelect;

const toDeployment = (row: DeploymentRow) =>
  Deployment.restore({
    id: row.id,
    projectId: row.projectId,
    serviceName: row.serviceName,
    version: row.version,
    commitSha: row.commitSha,
    description: row.description,
    environment: row.environment,
    source: row.source,
    deployedAt: row.deployedAt,
  });

export class DrizzleDeploymentRepository implements DeploymentRepository {
  constructor(private readonly database: Database) {}

  async findByVersion(projectId: string, serviceName: string, version: string): Promise<Deployment | null> {
    const [row] = await this.database
      .select()
      .from(deployments)
      .where(and(eq(deployments.projectId, projectId), eq(deployments.serviceName, serviceName), eq(deployments.version, version)))
      .limit(1);
    return row ? toDeployment(row) : null;
  }

  async save(deployment: Deployment): Promise<void> {
    const { id, ...fields } = deployment.snapshot();
    // Two ingest batches may detect the same version at once: the unique version index keeps one, the other is a no-op.
    await this.database
      .insert(deployments)
      .values({ id, ...fields })
      .onConflictDoUpdate({
        target: deployments.id,
        set: {
          commitSha: fields.commitSha,
          description: fields.description,
          environment: fields.environment,
          source: fields.source,
          deployedAt: fields.deployedAt,
        },
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) return;
        return Promise.reject(error);
      });
  }

  async list(projectId: string, limit: number): Promise<Deployment[]> {
    const rows = await this.database
      .select()
      .from(deployments)
      .where(eq(deployments.projectId, projectId))
      .orderBy(desc(deployments.deployedAt))
      .limit(limit);
    return rows.map(toDeployment);
  }
}

const isUniqueViolation = (error: unknown) => typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
