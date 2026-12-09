import { describe, expect, it } from 'vitest';
import { callProcedure, TEST_MEMBER_CONTEXT } from '../../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { GetServiceDependencies } from '../../../application/usecases/get-service-dependencies.js';
import { ListSpanLogs } from '../../../application/usecases/list-span-logs.js';
import { createServicesRouter, createSpansRouter } from './tracing-routers.js';

const TRACE = 'a'.repeat(32);
const SPAN = 'b'.repeat(16);

function setup() {
  const asked: unknown[] = [];
  const appRouter = router({
    services: createServicesRouter({
      getServiceDependencies: new GetServiceDependencies({
        tallies: async (projectId) => {
          asked.push(projectId);
          return [{ callerService: 'shop', calleeService: 'payments', callCount: 4, errorCount: 1, totalDurationMs: 100 }];
        },
      }),
    }),
    spans: createSpansRouter({
      listSpanLogs: new ListSpanLogs({
        of: async (projectId, traceId, spanId) => {
          asked.push([projectId, traceId, spanId]);
          return [
            {
              id: 'log-1',
              traceId,
              spanId,
              serviceName: 'shop',
              timestamp: new Date('2026-12-08T10:00:00Z'),
              severityNumber: 17,
              severityText: 'ERROR',
              body: 'card declined',
              attributes: {},
            },
          ];
        },
      }),
    }),
  });
  return { appRouter, asked };
}

const HOUR = { from: new Date('2026-12-08T10:00:00Z'), to: new Date('2026-12-08T11:00:00Z') };

describe('services.dependencies', () => {
  it('answers the dependencies between the services of the current project', async () => {
    const { appRouter, asked } = setup();

    const answer = await callProcedure(appRouter, 'services.dependencies', HOUR);

    expect(answer.status).toBe(200);
    expect(answer.data).toEqual([
      { callerService: 'shop', calleeService: 'payments', callCount: 4, errorCount: 1, errorRate: 25, avgDurationMs: 25 },
    ]);
    expect(asked).toEqual([TEST_MEMBER_CONTEXT.project.id]);
  });

  it('answers 400 with the rule broken for a period longer than 7 days', async () => {
    const answer = await callProcedure(setup().appRouter, 'services.dependencies', {
      from: new Date('2026-11-01T00:00:00Z'),
      to: new Date('2026-12-08T00:00:00Z'),
    });

    expect(answer.status).toBe(400);
    expect(answer.appError).toEqual({ code: 'SERVICE_MAP_PERIOD_INVALID', kind: 'VALIDATION', params: { maxDays: 7 } });
  });

  it('needs a signed-in member', async () => {
    expect((await callProcedure(setup().appRouter, 'services.dependencies', HOUR, { context: {} })).status).toBe(401);
  });
});

describe('spans.logs', () => {
  it('answers the logs of a span of the current project', async () => {
    const { appRouter, asked } = setup();

    const answer = await callProcedure(appRouter, 'spans.logs', { traceId: TRACE, spanId: SPAN });

    expect(answer.status).toBe(200);
    expect(answer.data).toMatchObject({ logs: [{ body: 'card declined', severityNumber: 17 }], truncated: false });
    expect(asked).toEqual([[TEST_MEMBER_CONTEXT.project.id, TRACE, SPAN]]);
  });

  it('answers 400 for ids that are not a trace id and a span id', async () => {
    expect((await callProcedure(setup().appRouter, 'spans.logs', { traceId: 'abc', spanId: SPAN })).status).toBe(400);
    expect((await callProcedure(setup().appRouter, 'spans.logs', { traceId: TRACE, spanId: 'xyz' })).status).toBe(400);
  });
});
