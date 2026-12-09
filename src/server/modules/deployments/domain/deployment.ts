import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

/** How Tracklime learned of the deployment: reported by CI or a person, or detected from a new service.version. */
export type DeploymentSource = 'reported' | 'detected';

export interface DeploymentSnapshot {
  id: string;
  projectId: string;
  serviceName: string;
  version: string;
  commitSha: string | null;
  description: string | null;
  environment: string | null;
  source: DeploymentSource;
  deployedAt: Date;
}

export interface DeploymentReport {
  projectId: string;
  serviceName: string;
  version: string;
  commitSha?: string | null;
  description?: string | null;
  environment?: string | null;
  deployedAt: Date;
}

export class InvalidDeploymentError extends ValidationError<'DEPLOYMENT_INVALID'> {
  constructor(field: string) {
    super('DEPLOYMENT_INVALID', `The deployment ${field} is invalid.`, { field });
  }
}

const blankToNull = (value: string | null | undefined) => (value && value.trim() !== '' ? value.trim() : null);

/** A version of a service put in production. One per service and version in a project. */
export class Deployment {
  private constructor(private props: DeploymentSnapshot) {}

  static report(id: string, report: DeploymentReport): Either<InvalidDeploymentError, Deployment> {
    const serviceName = report.serviceName.trim();
    const version = report.version.trim();
    const commitSha = blankToNull(report.commitSha)?.toLowerCase() ?? null;
    const description = blankToNull(report.description);
    const environment = blankToNull(report.environment);
    if (serviceName.length === 0 || serviceName.length > 255) return left(new InvalidDeploymentError('serviceName'));
    if (version.length === 0 || version.length > 100) return left(new InvalidDeploymentError('version'));
    if (commitSha !== null && !/^[0-9a-f]{7,40}$/.test(commitSha)) return left(new InvalidDeploymentError('commitSha'));
    if (description !== null && description.length > 1000) return left(new InvalidDeploymentError('description'));
    if (environment !== null && environment.length > 50) return left(new InvalidDeploymentError('environment'));
    return right(
      new Deployment({ id, projectId: report.projectId, serviceName, version, commitSha, description, environment, source: 'reported', deployedAt: report.deployedAt }),
    );
  }

  /** The telemetry carried a version of the service never seen before: it was deployed around its first span. */
  static detect(id: string, projectId: string, serviceName: string, version: string, firstSeenAt: Date): Deployment {
    return new Deployment({ id, projectId, serviceName, version, commitSha: null, description: null, environment: null, source: 'detected', deployedAt: firstSeenAt });
  }

  static restore(snapshot: DeploymentSnapshot): Deployment {
    return new Deployment({ ...snapshot });
  }

  /** A report of a deployment already known (detected, or reported before) brings its details. */
  confirm(details: Pick<DeploymentSnapshot, 'commitSha' | 'description' | 'environment' | 'deployedAt'>): void {
    this.props = { ...this.props, ...details, source: 'reported' };
  }

  get id(): string {
    return this.props.id;
  }

  snapshot(): DeploymentSnapshot {
    return { ...this.props };
  }
}
