import express from 'express';
import { describe, expect, it } from 'vitest';
import { GetTimeline } from '../../../application/usecases/get-timeline.js';
import type { SubjectAttributes, SupportTelemetry } from '../../../application/usecases/support-telemetry.js';
import { createSupportHttpRouter } from './support-http-router.js';

const NOW = new Date('2026-12-08T12:00:00Z');

async function get(path: string) {
  const asked: Array<{ projectId: string; subject: SubjectAttributes }> = [];
  const telemetry: SupportTelemetry = {
    requestsOf: async (projectId, subject) => {
      asked.push({ projectId, subject });
      return [{ traceId: 'a'.repeat(32), name: 'POST /checkout', serviceName: 'shop', startedAt: new Date('2026-12-08T11:00:00Z'), durationMs: 90, failed: true, statusMessage: 'declined' }];
    },
    logsOf: async () => [],
    recentEndUsers: async () => [],
  };
  const app = express();
  app.use(
    createSupportHttpRouter(new GetTimeline(telemetry, { now: () => NOW }), (_req, res, next) => {
      res.locals.apiKeyProjectId = 'p1';
      next();
    }),
  );
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const response = await fetch(`http://127.0.0.1:${port}${path}`);
  server.close();
  return { status: response.status, body: (await response.json()) as Record<string, unknown>, asked };
}

describe('GET /v1/end-users/:identifier/context', () => {
  it('answers the timeline of the end user in the project of the API key', async () => {
    const answer = await get('/v1/end-users/ada%40shop.test/context');

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ kind: 'end-user', identifier: 'ada@shop.test', summary: { requestCount: 1, failedRequestCount: 1 } });
    expect(answer.asked[0]).toMatchObject({ projectId: 'p1', subject: { identifier: 'ada@shop.test' } });
  });

  it('answers 400 for a period that is not a date, or longer than 31 days', async () => {
    expect((await get('/v1/end-users/ada/context?from=yesterday')).status).toBe(400);
    const tooLong = await get('/v1/end-users/ada/context?from=2026-09-01T00:00:00Z');
    expect(tooLong).toMatchObject({ status: 400, body: { code: 'TIMELINE_PERIOD_INVALID' } });
  });
});
