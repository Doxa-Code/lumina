import express from 'express';
import { describe, expect, it } from 'vitest';
import { callProcedure } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import type { DeploymentRepository } from '../../application/usecases/deployment-repository.js';
import { ListDeployments } from '../../application/usecases/list-deployments.js';
import { ReportDeployment } from '../../application/usecases/report-deployment.js';
import { Deployment } from '../../domain/deployment.js';
import { createDeploymentHttpRouter } from './http/deployment-http-router.js';
import { createDeploymentRouter } from './trpc/deployment-router.js';

const NOW = new Date('2026-12-08T12:00:00Z');

function buildUseCases() {
  const saved: Deployment[] = [];
  const repository: DeploymentRepository = {
    findByVersion: async () => null,
    save: async (deployment) => {
      saved.push(deployment);
    },
    list: async () => saved,
  };
  const telemetry = { requestCounts: async () => ({ requests: 0, failedRequests: 0 }), errorGroupsFirstSeen: async () => [] };
  return {
    saved,
    listDeployments: new ListDeployments(repository, telemetry),
    reportDeployment: new ReportDeployment(repository, { next: () => 'd1' }, { now: () => NOW }),
  };
}

describe('deployments router', () => {
  it('reports a deployment of the current project and lists it with its impact', async () => {
    const cases = buildUseCases();
    const appRouter = router({ deployments: createDeploymentRouter(cases) });

    const reported = await callProcedure(appRouter, 'deployments.report', { serviceName: 'checkout', version: '2.0.0' }, { mutation: true });
    const listed = await callProcedure(appRouter, 'deployments.list', undefined);

    expect(reported.status).toBe(200);
    expect(listed.data).toEqual([expect.objectContaining({ id: 'd1', projectId: '6f1d2c3b-0000-4000-8000-000000000001', impact: expect.objectContaining({ verdict: 'not-enough-data' }) })]);
  });

  it('answers 400 with DEPLOYMENT_INVALID for a commit that is not a sha', async () => {
    const answer = await callProcedure(
      router({ deployments: createDeploymentRouter(buildUseCases()) }),
      'deployments.report',
      { serviceName: 'checkout', version: '2.0.0', commitSha: 'main' },
      { mutation: true },
    );

    expect(answer.status).toBe(400);
    expect(answer.appError).toEqual({ code: 'DEPLOYMENT_INVALID', kind: 'VALIDATION', params: { field: 'commitSha' } });
  });
});

describe('POST /v1/deployments', () => {
  async function post(body: unknown) {
    const cases = buildUseCases();
    const app = express();
    app.use(express.json());
    app.use(
      createDeploymentHttpRouter(cases.reportDeployment, (_req, res, next) => {
        res.locals.apiKeyProjectId = 'p1';
        next();
      }),
    );
    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const response = await fetch(`http://127.0.0.1:${port}/v1/deployments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    server.close();
    return { status: response.status, body: await response.json(), saved: cases.saved };
  }

  it('records the deployment for the project of the API key', async () => {
    const answer = await post({ serviceName: 'checkout', version: '2.0.0', commitSha: 'ABCDEF1', environment: 'production' });

    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({ projectId: 'p1', version: '2.0.0', commitSha: 'abcdef1', source: 'reported' });
    expect(answer.saved).toHaveLength(1);
  });

  it('answers 400 without the version, or with an invalid one', async () => {
    expect((await post({ serviceName: 'checkout' })).status).toBe(400);
    const invalid = await post({ serviceName: 'checkout', version: ' ' });
    expect(invalid).toMatchObject({ status: 400, body: { code: 'DEPLOYMENT_INVALID', params: { field: 'version' } } });
  });
});
