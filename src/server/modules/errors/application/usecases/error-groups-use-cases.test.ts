import { describe, expect, it } from 'vitest';
import type { ErrorGroupStatus } from '../../../../../shared/error-groups.js';
import { ErrorGroup } from '../../domain/error-group.js';
import { type ErrorOccurrence, signatureOf } from '../../domain/error-occurrence.js';
import { tallyOf } from '../../domain/error-tally.js';
import { InMemoryErrorGroupRepository } from '../../infra/db/in-memory-error-group-repository.js';
import { AssignErrorGroups } from './assign-error-groups.js';
import { ChangeErrorGroupsStatus } from './change-error-groups-status.js';
import { GetErrorsOverview } from './get-errors-overview.js';
import { ListErrorGroups } from './list-error-groups.js';
import { MergeErrorGroups } from './merge-error-groups.js';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const PROJECT = { id: 'project-1', organizationId: 'organization-1' };
const ADA = { id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01', name: 'Ada Lovelace', email: 'ada@example.com' };
const clock = { now: () => NOW };
const fingerprints = { of: (occurrence: ErrorOccurrence) => signatureOf(occurrence) };
const members = { of: async (organizationId: string) => (organizationId === PROJECT.organizationId ? [ADA] : []) };

const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);
const occurrence = (hours: number, message: string, serviceName = 'checkout'): ErrorOccurrence => ({
  serviceName,
  type: 'Error',
  message,
  occurredAt: hoursAgo(hours),
});

async function setup(occurrences: ErrorOccurrence[] = [], statuses: Record<string, ErrorGroupStatus> = {}) {
  const groups = new InMemoryErrorGroupRepository();
  const byMessage = new Map<string, ErrorOccurrence[]>();
  for (const one of occurrences) byMessage.set(one.message, [...(byMessage.get(one.message) ?? []), one]);
  const opened = [...byMessage].map(([message, ofMessage]) => {
    const group = ErrorGroup.open(message, PROJECT.id, signatureOf(ofMessage[0] as ErrorOccurrence), tallyOf(ofMessage));
    group.changeStatus(statuses[message] ?? 'active');
    return group;
  });
  await groups.add(opened);
  const source = { of: async (_projectId: string, since: Date) => occurrences.filter((one) => one.occurredAt > since), identicalOf: async () => [] };
  return { groups, source };
}

const listInput = { status: 'active' as const, service: null, search: '', sort: 'last-seen' as const, page: 1 };

describe('listing error groups', () => {
  it('pages the groups of the status, each with its occurrences per hour in the last 24 hours', async () => {
    const { groups, source } = await setup([occurrence(0.5, 'timeout'), occurrence(0.6, 'timeout'), occurrence(30, 'timeout'), occurrence(3.5, 'refused'), occurrence(1, 'old', 'billing')], { old: 'resolved' });

    const result = await new ListErrorGroups(groups, source, fingerprints, clock).execute(PROJECT.id, listInput);

    if (!result.ok) return expect.fail('listing never fails');
    expect(result.value.total).toBe(2);
    expect(result.value.pageCount).toBe(1);
    const [timeout, refused] = result.value.items;
    expect(timeout?.title).toBe('timeout');
    expect(timeout?.eventCount).toBe(3);
    expect(timeout?.histogram).toHaveLength(24);
    expect(timeout?.histogram[23]).toBe(2);
    expect(timeout?.histogram.reduce((sum, count) => sum + count, 0)).toBe(2);
    expect(refused?.histogram[20]).toBe(1);
  });

  it('filters by service and search, and sorts by events', async () => {
    const { groups, source } = await setup([occurrence(1, 'Payment declined', 'billing'), occurrence(2, 'payment timeout'), occurrence(3, 'payment timeout'), occurrence(4, 'cart empty')]);
    const list = new ListErrorGroups(groups, source, fingerprints, clock);

    const searched = await list.execute(PROJECT.id, { ...listInput, search: 'PAYMENT', sort: 'events' });
    const ofBilling = await list.execute(PROJECT.id, { ...listInput, service: 'billing' });

    expect(searched.ok && searched.value.items.map((item) => item.title)).toEqual(['payment timeout', 'Payment declined']);
    expect(ofBilling.ok && ofBilling.value.items.map((item) => item.title)).toEqual(['Payment declined']);
  });
});

describe('the errors overview', () => {
  it('counts the groups per status and compares the last 24 hours with the 24 hours before', async () => {
    const { groups, source } = await setup([occurrence(1, 'timeout'), occurrence(2, 'timeout'), occurrence(5, 'refused', 'billing'), occurrence(30, 'timeout'), occurrence(50, 'too old')], { refused: 'ignored' });

    const result = await new GetErrorsOverview(groups, source, members, clock).execute(PROJECT);

    if (!result.ok) return expect.fail('the overview never fails');
    expect(result.value.countByStatus).toEqual({ active: 2, ignored: 1, resolved: 0 });
    expect(result.value.services).toEqual(['billing', 'checkout']);
    expect(result.value.assignees).toEqual([ADA]);
    expect(result.value.eventsLast24h).toBe(3);
    expect(result.value.eventsPrevious24h).toBe(1);
    expect(result.value.change).toBe(200);
    expect(result.value.histogram.reduce((sum, count) => sum + count, 0)).toBe(3);
  });
});

describe('changing the status of error groups', () => {
  it('changes every group asked for', async () => {
    const { groups } = await setup([occurrence(1, 'timeout'), occurrence(2, 'refused')]);

    const result = await new ChangeErrorGroupsStatus(groups).execute(PROJECT.id, { groupIds: ['timeout', 'refused'], status: 'resolved' });

    expect(result.ok).toBe(true);
    expect(await groups.countByStatus(PROJECT.id)).toEqual({ active: 0, ignored: 0, resolved: 2 });
  });

  it('changes none when one of them is not in the project', async () => {
    const { groups } = await setup([occurrence(1, 'timeout')]);

    const result = await new ChangeErrorGroupsStatus(groups).execute('other-project', { groupIds: ['timeout'], status: 'ignored' });

    expect(result.ok).toBe(false);
    expect(!result.ok && [result.error.code, result.error.kind]).toEqual(['ERROR_GROUPS_NOT_FOUND', 'NOT_FOUND']);
    expect(await groups.countByStatus(PROJECT.id)).toEqual({ active: 1, ignored: 0, resolved: 0 });
  });
});

describe('assigning error groups', () => {
  it('assigns to a member of the organization and unassigns', async () => {
    const { groups } = await setup([occurrence(1, 'timeout')]);
    const assign = new AssignErrorGroups(groups, members);

    expect((await assign.execute(PROJECT, { groupIds: ['timeout'], assigneeId: ADA.id })).ok).toBe(true);
    expect((await groups.findByIds(PROJECT.id, ['timeout']))[0]?.assigneeId).toBe(ADA.id);

    await assign.execute(PROJECT, { groupIds: ['timeout'], assigneeId: null });
    expect((await groups.findByIds(PROJECT.id, ['timeout']))[0]?.assigneeId).toBeNull();
  });

  it('refuses someone who is not a member of the organization', async () => {
    const { groups } = await setup([occurrence(1, 'timeout')]);

    const result = await new AssignErrorGroups(groups, members).execute(PROJECT, { groupIds: ['timeout'], assigneeId: '9d1c2b3a-0000-4000-8000-000000000000' });

    expect(!result.ok && [result.error.code, result.error.kind]).toEqual(['ASSIGNEE_NOT_MEMBER', 'BUSINESS_RULE']);
  });

  it('refuses groups that are not in the project', async () => {
    const { groups } = await setup([occurrence(1, 'timeout')]);

    const result = await new AssignErrorGroups(groups, members).execute(PROJECT, { groupIds: ['timeout', 'missing'], assigneeId: null });

    expect(!result.ok && result.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
  });
});

describe('merging error groups', () => {
  it('keeps the target with the events of the others, which go away', async () => {
    const { groups } = await setup([occurrence(1, 'timeout'), occurrence(2, 'refused'), occurrence(3, 'refused'), occurrence(4, 'reset')]);

    const result = await new MergeErrorGroups(groups).execute(PROJECT.id, { targetId: 'timeout', groupIds: ['refused', 'reset', 'timeout'] });

    expect(result.ok).toBe(true);
    const remaining = await groups.allOf(PROJECT.id);
    expect(remaining.map((group) => [group.id, group.eventCount])).toEqual([['timeout', 4]]);
    expect(remaining[0]?.fingerprints).toHaveLength(3);
  });

  it('merges nothing when one of them is not in the project', async () => {
    const { groups } = await setup([occurrence(1, 'timeout'), occurrence(2, 'refused')]);

    const result = await new MergeErrorGroups(groups).execute(PROJECT.id, { targetId: 'timeout', groupIds: ['refused', 'missing'] });

    expect(!result.ok && result.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
    expect(await groups.allOf(PROJECT.id)).toHaveLength(2);
  });
});
