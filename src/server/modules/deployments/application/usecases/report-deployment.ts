import { type Either, isLeft, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { Deployment, type InvalidDeploymentError } from '../../domain/deployment.js';
import type { DeploymentOutput, ReportDeploymentInput } from '../dto/deployment-dto.js';
import type { DeploymentRepository } from './deployment-repository.js';

/** CI or a person says a version of a service is in production. Reporting the same version again completes it. */
export class ReportDeployment {
  constructor(
    private readonly deployments: DeploymentRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: ReportDeploymentInput): Promise<Either<InvalidDeploymentError, DeploymentOutput>> {
    const reported = Deployment.report(this.ids.next(), { ...input, deployedAt: input.deployedAt ?? this.clock.now() });
    if (isLeft(reported)) return reported;

    const { projectId, serviceName, version, commitSha, description, environment, deployedAt } = reported.value.snapshot();
    const known = await this.deployments.findByVersion(projectId, serviceName, version);
    const deployment = known ?? reported.value;
    if (known) known.confirm({ commitSha, description, environment, deployedAt });

    await this.deployments.save(deployment);
    return right(deployment.snapshot());
  }
}
