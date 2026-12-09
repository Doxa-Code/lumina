import { describe, expect, it } from 'vitest';
import { Deployment } from './deployment';

const PROJECT = 'p1';
const AT = new Date('2026-12-08T10:00:00Z');

describe('Deployment.report', () => {
  it('records the version of a service that CI or a person reported', () => {
    const deployment = Deployment.report('d1', {
      projectId: PROJECT,
      serviceName: ' checkout ',
      version: ' 1.4.0 ',
      commitSha: 'A1B2C3D',
      description: 'New payment flow',
      environment: 'production',
      deployedAt: AT,
    });

    expect(deployment.ok && deployment.value.snapshot()).toEqual({
      id: 'd1',
      projectId: PROJECT,
      serviceName: 'checkout',
      version: '1.4.0',
      commitSha: 'a1b2c3d',
      description: 'New payment flow',
      environment: 'production',
      source: 'reported',
      deployedAt: AT,
    });
  });

  it.each([
    [{ serviceName: '' }, 'serviceName'],
    [{ version: '' }, 'version'],
    [{ version: 'v'.repeat(101) }, 'version'],
    [{ commitSha: 'not-a-sha' }, 'commitSha'],
    [{ description: 'd'.repeat(1001) }, 'description'],
  ])('refuses %j', (overrides, field) => {
    const deployment = Deployment.report('d1', { projectId: PROJECT, serviceName: 'checkout', version: '1.4.0', deployedAt: AT, ...overrides });

    expect(!deployment.ok && deployment.error.code).toBe('DEPLOYMENT_INVALID');
    expect(!deployment.ok && deployment.error.params).toEqual({ field });
  });
});

describe('Deployment.detect', () => {
  it('records a version seen for the first time in the telemetry (service.version)', () => {
    const deployment = Deployment.detect('d2', PROJECT, 'checkout', '1.5.0', AT);

    expect(deployment.snapshot()).toMatchObject({ source: 'detected', version: '1.5.0', deployedAt: AT, commitSha: null });
  });

  it('takes the details of a later report, and the moment the report gives', () => {
    const deployment = Deployment.detect('d2', PROJECT, 'checkout', '1.5.0', AT);
    const reportedAt = new Date('2026-12-08T09:58:00Z');

    deployment.confirm({ commitSha: 'abcdef1', description: 'Hotfix', environment: 'production', deployedAt: reportedAt });

    expect(deployment.snapshot()).toMatchObject({ source: 'reported', commitSha: 'abcdef1', description: 'Hotfix', deployedAt: reportedAt });
  });
});
