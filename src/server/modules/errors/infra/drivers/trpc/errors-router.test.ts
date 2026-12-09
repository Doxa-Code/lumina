import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { describe, expect, it } from 'vitest';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { AssignErrorGroups } from '../../../application/usecases/assign-error-groups.js';
import { ChangeErrorGroupsStatus } from '../../../application/usecases/change-error-groups-status.js';
import { GetErrorsOverview } from '../../../application/usecases/get-errors-overview.js';
import { ListErrorGroups } from '../../../application/usecases/list-error-groups.js';
import { MergeErrorGroups } from '../../../application/usecases/merge-error-groups.js';
import { SyncErrorGroups } from '../../../application/usecases/sync-error-groups.js';
import { type ErrorOccurrence, signatureOf } from '../../../domain/error-occurrence.js';
import { InMemoryErrorGroupRepository } from '../../db/in-memory-error-group-repository.js';
import { createErrorsRouter } from './errors-router.js';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const PROJECT = { id: 'project-1', organizationId: 'organization-1', name: 'Shop', slug: 'shop', environment: 'production' };
const occurrences: ErrorOccurrence[] = [
  { serviceName: 'checkout', type: 'Error', message: 'timeout', occurredAt: new Date('2026-12-08T11:30:00.000Z') },
];

function setup() {
  const groups = new InMemoryErrorGroupRepository();
  const source = {
    of: async () => occurrences,
    identicalOf: async () => occurrences.map(({ occurredAt, ...wording }) => ({ ...wording, count: 1, firstSeenAt: occurredAt, lastSeenAt: occurredAt })),
  };
  const fingerprints = { of: signatureOf };
  const clock = { now: () => NOW };
  const members = { of: async () => [] };
  let next = 0;
  const appRouter = router({
    errors: createErrorsRouter({
      syncErrorGroups: new SyncErrorGroups(groups, source, fingerprints, { next: () => `3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5${++next}` }),
      listErrorGroups: new ListErrorGroups(groups, source, fingerprints, clock),
      getErrorsOverview: new GetErrorsOverview(groups, source, members, clock),
      changeErrorGroupsStatus: new ChangeErrorGroupsStatus(groups),
      assignErrorGroups: new AssignErrorGroups(groups, members),
      mergeErrorGroups: new MergeErrorGroups(groups),
    }),
  });

  const call = async (procedure: string, input: unknown, method: 'GET' | 'POST') => {
    const url = new URL(`http://tracklime.test/api/trpc/errors.${procedure}`);
    if (method === 'GET') url.searchParams.set('input', JSON.stringify(superjson.serialize(input)));
    const response = await fetchRequestHandler({
      endpoint: '/api/trpc',
      req: new Request(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'POST' ? JSON.stringify(superjson.serialize(input)) : undefined,
      }),
      router: appRouter,
      createContext: () => ({ req: {} as never, res: {} as never, user: { id: 'user-1', toJSON: () => ({}) }, project: PROJECT }),
    });
    return { status: response.status, body: (await response.json()) as { result?: { data: { json: unknown } }; error?: { json: { data: { appError: unknown } } } } };
  };
  return { call };
}

describe('errors router', () => {
  it('syncs, then lists the groups of the project with their histogram', async () => {
    const { call } = setup();

    expect((await call('sync', undefined, 'POST')).status).toBe(200);
    const listed = await call('list', {}, 'GET');

    expect(listed.status).toBe(200);
    expect(listed.body.result?.data.json).toMatchObject({ total: 1, page: 1, pageCount: 1, items: [{ title: 'timeout', eventCount: 1, status: 'active' }] });
  });

  it('answers 404 with the code when changing the status of a group that is not in the project', async () => {
    const { call } = setup();

    const answer = await call('changeStatus', { groupIds: ['0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01'], status: 'resolved' }, 'POST');

    expect(answer.status).toBe(404);
    expect(answer.body.error?.json.data.appError).toEqual({ code: 'ERROR_GROUPS_NOT_FOUND', kind: 'NOT_FOUND', params: { missing: 1 } });
  });

  it('answers 422 when assigning to someone outside the organization', async () => {
    const { call } = setup();

    const answer = await call('assign', { groupIds: ['0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01'], assigneeId: '9d1c2b3a-0000-4000-8000-000000000000' }, 'POST');

    expect(answer.status).toBe(422);
    expect(answer.body.error?.json.data.appError).toMatchObject({ code: 'ASSIGNEE_NOT_MEMBER' });
  });
});
