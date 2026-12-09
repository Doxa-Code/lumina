import { describe, expect, it } from 'vitest';
import { Deployment } from '../../domain/deployment.js';
import type { DeploymentRepository } from './deployment-repository.js';
import type { DeploymentTelemetry } from './deployment-telemetry.js';
import { DetectDeployments, firstSeenVersions } from './detect-deployments.js';
import { ListDeployments } from './list-deployments.js';
import { ReportDeployment } from './report-deployment.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };

class InMemoryDeployments implements DeploymentRepository {
  readonly saved = new Map<string, Deployment>();
  finds = 0;
  async findByVersion(projectId: string, serviceName: string, version: string) {
    this.finds += 1;
    return [...this.saved.values()].find((deployment) => {
      const { projectId: p, serviceName: s, version: v } = deployment.snapshot();
      return p === projectId && s === serviceName && v === version;
    }) ?? null;
  }
  async save(deployment: Deployment) {
    this.saved.set(deployment.id, Deployment.restore(deployment.snapshot()));
  }
  async list(projectId: string, limit: number) {
    return [...this.saved.values()]
      .filter((deployment) => deployment.snapshot().projectId === projectId)
      .sort((a, b) => b.snapshot().deployedAt.getTime() - a.snapshot().deployedAt.getTime())
      .slice(0, limit);
  }
}

const sequentialIds = () => {
  let next = 0;
  return { next: () => `d${++next}` };
};

describe('ReportDeployment', () => {
  it('records the deployment, now when no moment is given', async () => {
    const deployments = new InMemoryDeployments();

    const reported = await new ReportDeployment(deployments, sequentialIds(), clock).execute({ projectId: 'p1', serviceName: 'checkout', version: '2.0.0' });

    expect(reported.ok && reported.value).toMatchObject({ id: 'd1', source: 'reported', deployedAt: NOW });
    expect(deployments.saved.size).toBe(1);
  });

  it('completes the deployment already detected for the same version instead of recording it twice', async () => {
    const deployments = new InMemoryDeployments();
    await deployments.save(Deployment.detect('d0', 'p1', 'checkout', '2.0.0', new Date('2026-12-08T11:00:00Z')));

    const reported = await new ReportDeployment(deployments, sequentialIds(), clock).execute({
      projectId: 'p1',
      serviceName: 'checkout',
      version: '2.0.0',
      commitSha: 'abcdef1',
    });

    expect(reported.ok && reported.value).toMatchObject({ id: 'd0', source: 'reported', commitSha: 'abcdef1' });
    expect(deployments.saved.size).toBe(1);
  });

  it('refuses an invalid report', async () => {
    const reported = await new ReportDeployment(new InMemoryDeployments(), sequentialIds(), clock).execute({ projectId: 'p1', serviceName: '', version: '1' });

    expect(!reported.ok && reported.error.code).toBe('DEPLOYMENT_INVALID');
  });
});

describe('DetectDeployments', () => {
  it('records each version never seen, once, and stops asking the database about versions it knows', async () => {
    const deployments = new InMemoryDeployments();
    const detect = new DetectDeployments(deployments, sequentialIds());
    const seen = [{ serviceName: 'checkout', version: '2.1.0', firstSeenAt: NOW }];

    await detect.execute('p1', seen);
    await detect.execute('p1', seen);

    expect([...deployments.saved.values()].map((deployment) => deployment.snapshot())).toEqual([
      expect.objectContaining({ source: 'detected', version: '2.1.0', deployedAt: NOW }),
    ]);
    expect(deployments.finds).toBe(1);
  });
});

describe('firstSeenVersions', () => {
  it('keeps each version of a service once, at its earliest span, and ignores spans without a version', () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 8, 12, minute));
    expect(
      firstSeenVersions([
        { serviceName: 'checkout', serviceVersion: '2.1.0', startTime: at(5) },
        { serviceName: 'checkout', serviceVersion: '2.1.0', startTime: at(1) },
        { serviceName: 'search', serviceVersion: '2.1.0', startTime: at(3) },
        { serviceName: 'search', serviceVersion: null, startTime: at(0) },
      ]),
    ).toEqual([
      { serviceName: 'checkout', version: '2.1.0', firstSeenAt: at(1) },
      { serviceName: 'search', version: '2.1.0', firstSeenAt: at(3) },
    ]);
  });
});

describe('ListDeployments', () => {
  it('tells, for each deployment, how failures changed in the hour around it and which errors it brought', async () => {
    const deployments = new InMemoryDeployments();
    const deployedAt = new Date('2026-12-08T10:00:00Z');
    await deployments.save(Deployment.detect('d1', 'p1', 'checkout', '2.0.0', deployedAt));
    const windows: Array<[Date, Date]> = [];
    const telemetry: DeploymentTelemetry = {
      requestCounts: async (_projectId, _service, from, to) => {
        windows.push([from, to]);
        return from < deployedAt ? { requests: 100, failedRequests: 1 } : { requests: 100, failedRequests: 15 };
      },
      errorGroupsFirstSeen: async () => [{ id: 'g1', title: 'Card declined', firstSeenAt: deployedAt }],
    };

    const [listed] = await new ListDeployments(deployments, telemetry).execute({ projectId: 'p1' });

    expect(listed).toMatchObject({ id: 'd1', impact: { verdict: 'worse' }, newErrorGroups: [{ id: 'g1' }] });
    expect(windows).toEqual([
      [new Date('2026-12-08T09:00:00Z'), deployedAt],
      [deployedAt, new Date('2026-12-08T11:00:00Z')],
    ]);
  });
});
