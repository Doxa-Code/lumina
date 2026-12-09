import { describe, expect, it } from 'vitest';
import { callProcedure } from '../../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { GetErrorGroupBrief } from '../../../application/usecases/get-error-group-brief.js';
import { GetTimeline } from '../../../application/usecases/get-timeline.js';
import { ListEndUsers } from '../../../application/usecases/list-end-users.js';
import { SearchEverything } from '../../../application/usecases/search-everything.js';
import type { SearchIndex } from '../../../application/usecases/search-index.js';
import type { SupportTelemetry } from '../../../application/usecases/support-telemetry.js';
import { createSupportRouter } from './support-router.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };

function setup() {
  const telemetry: SupportTelemetry = {
    requestsOf: async () => [
      { traceId: 'a'.repeat(32), name: 'POST /checkout', serviceName: 'shop', startedAt: new Date('2026-12-08T11:00:00Z'), durationMs: 90, failed: true, statusMessage: 'declined' },
    ],
    logsOf: async () => [],
    recentEndUsers: async () => [],
  };
  const index: SearchIndex = {
    traceById: async (_projectId, traceId) => ({ type: 'trace', id: traceId, title: 'GET /', detail: null, at: null }),
    traceBySpanId: async () => null,
    endUsers: async () => [],
    errorGroups: async () => [],
    services: async () => [],
    requests: async () => [],
    logs: async () => [],
  };
  return router({
    support: createSupportRouter({
      getTimeline: new GetTimeline(telemetry, clock),
      listEndUsers: new ListEndUsers(telemetry, clock),
      searchEverything: new SearchEverything(index),
      getErrorGroupBrief: new GetErrorGroupBrief({ find: async () => null, latestErrorSpan: async () => null }),
    }),
  });
}

describe('support.timeline', () => {
  it('answers the timeline of an end user of the current project', async () => {
    const answer = await callProcedure(setup(), 'support.timeline', { kind: 'end-user', identifier: 'ada-42' });

    expect(answer.status).toBe(200);
    expect(answer.data).toMatchObject({ identifier: 'ada-42', summary: { requestCount: 1, failedRequestCount: 1 } });
  });

  it('answers 400 with the rule broken for a period longer than 31 days', async () => {
    const answer = await callProcedure(setup(), 'support.timeline', {
      kind: 'end-user',
      identifier: 'ada-42',
      from: new Date('2026-09-01T00:00:00Z'),
      to: NOW,
    });

    expect(answer.status).toBe(400);
    expect(answer.appError).toEqual({ code: 'TIMELINE_PERIOD_INVALID', kind: 'VALIDATION', params: { maxDays: 31 } });
  });

  it('needs a project', async () => {
    const answer = await callProcedure(setup(), 'support.timeline', { kind: 'end-user', identifier: 'ada' }, { context: {} });

    expect(answer.status).toBe(401);
  });
});

describe('support.search', () => {
  it('goes to the trace of a trace id', async () => {
    const answer = await callProcedure(setup(), 'support.search', { term: 'B'.repeat(32) });

    expect(answer.data).toMatchObject({ kind: 'trace-id', hits: [{ type: 'trace', id: 'b'.repeat(32) }] });
  });
});

describe('support.errorGroup', () => {
  it('answers 404 for an error group the project does not have', async () => {
    const answer = await callProcedure(setup(), 'support.errorGroup', { errorGroupId: '6f1d2c3b-0000-4000-8000-0000000000e1' });

    expect(answer.status).toBe(404);
    expect(answer.appError).toMatchObject({ code: 'ERROR_GROUPS_NOT_FOUND' });
  });
});
