import { describe, expect, it } from 'vitest';
import { ErrorGroup } from '../../domain/error-group.js';
import { type ErrorOccurrence, type IdenticalOccurrences, signatureOf } from '../../domain/error-occurrence.js';
import { tallyOf } from '../../domain/error-tally.js';
import { InMemoryErrorGroupRepository } from '../../infra/db/in-memory-error-group-repository.js';
import type { ErrorOccurrences } from './error-occurrences.js';
import { SyncErrorGroups } from './sync-error-groups.js';

const PROJECT = 'project-1';
const occurrence = (iso: string, message: string, serviceName = 'checkout'): ErrorOccurrence => ({
  serviceName,
  type: 'Error',
  message,
  occurredAt: new Date(iso),
});
const fingerprints = { of: signatureOf };

/** What the store answers: the occurrences that read the same, counted together. */
function identicalIn(occurrences: ErrorOccurrence[]): IdenticalOccurrences[] {
  const byWording = new Map<string, IdenticalOccurrences>();
  for (const { serviceName, type, message, occurredAt } of occurrences) {
    const key = JSON.stringify([serviceName, type, message]);
    const seen = byWording.get(key);
    byWording.set(key, {
      serviceName,
      type,
      message,
      count: (seen?.count ?? 0) + 1,
      firstSeenAt: seen && seen.firstSeenAt < occurredAt ? seen.firstSeenAt : occurredAt,
      lastSeenAt: seen && seen.lastSeenAt > occurredAt ? seen.lastSeenAt : occurredAt,
    });
  }
  return [...byWording.values()];
}

const isIdentical = (one: ErrorOccurrence | IdenticalOccurrences): one is IdenticalOccurrences => 'count' in one;

function setup(occurrences: (ErrorOccurrence | IdenticalOccurrences)[]) {
  const groups = new InMemoryErrorGroupRepository();
  const identical = [...occurrences.filter(isIdentical), ...identicalIn(occurrences.filter((one): one is ErrorOccurrence => !isIdentical(one)))];
  const source: ErrorOccurrences = {
    of: () => Promise.reject(new Error('the sync reads the occurrences counted, never one by one')),
    identicalOf: async () => identical,
  };
  let next = 0;
  const sync = new SyncErrorGroups(groups, source, fingerprints, { next: () => `group-${++next}` });
  return { groups, sync };
}

describe('syncing error groups', () => {
  it('opens one group per error, with its events', async () => {
    const { groups, sync } = setup([
      occurrence('2026-12-08T10:00:00Z', 'order 1 failed'),
      occurrence('2026-12-08T11:00:00Z', 'order 2 failed'),
      occurrence('2026-12-08T12:00:00Z', 'timeout'),
    ]);

    const result = await sync.execute(PROJECT);

    expect(result).toEqual({ ok: true, value: { synced: 2 } });
    const all = await groups.allOf(PROJECT);
    expect(all.map((group) => [group.title, group.eventCount, group.status])).toEqual([
      ['order 1 failed', 2, 'active'],
      ['timeout', 1, 'active'],
    ]);
  });

  it('takes identical occurrences counted by the store, however many there are', async () => {
    const at = new Date('2026-12-08T10:00:00Z');
    const { groups, sync } = setup([
      { serviceName: 'checkout', type: 'Error', message: 'order 1 failed', count: 50_000, firstSeenAt: at, lastSeenAt: new Date('2026-12-08T18:00:00Z') },
      { serviceName: 'checkout', type: 'Error', message: 'order 2 failed', count: 70_000, firstSeenAt: new Date('2026-12-08T09:00:00Z'), lastSeenAt: at },
    ]);

    await sync.execute(PROJECT);

    const [group] = await groups.allOf(PROJECT);
    expect([group?.title, group?.eventCount, group?.firstSeenAt, group?.lastSeenAt]).toEqual([
      'order 2 failed',
      120_000,
      new Date('2026-12-08T09:00:00Z'),
      new Date('2026-12-08T18:00:00Z'),
    ]);
  });

  it('counts the events again on each sync instead of adding them up', async () => {
    const { groups, sync } = setup([occurrence('2026-12-08T10:00:00Z', 'timeout'), occurrence('2026-12-08T11:00:00Z', 'timeout')]);

    await sync.execute(PROJECT);
    const again = await sync.execute(PROJECT);

    const [group] = await groups.allOf(PROJECT);
    expect(group?.eventCount).toBe(2);
    expect(again).toEqual({ ok: true, value: { synced: 0 } });
  });

  it('keeps the status and assignee people set', async () => {
    const { groups, sync } = setup([occurrence('2026-12-08T10:00:00Z', 'timeout')]);
    await sync.execute(PROJECT);
    const [group] = await groups.allOf(PROJECT);
    group?.changeStatus('ignored');
    group?.assignTo('user-1');
    if (group) await groups.save([group]);

    await sync.execute(PROJECT);

    const [synced] = await groups.allOf(PROJECT);
    expect(synced?.status).toBe('ignored');
    expect(synced?.assigneeId).toBe('user-1');
  });

  it('counts the occurrences of a merged error in the group it was merged into', async () => {
    const timeout = occurrence('2026-12-08T10:00:00Z', 'timeout');
    const refused = occurrence('2026-12-08T11:00:00Z', 'connection refused', 'billing');
    const { groups, sync } = setup([timeout, refused, refused]);
    const target = ErrorGroup.open('target', PROJECT, signatureOf(timeout), tallyOf([timeout]));
    target.absorb([ErrorGroup.open('absorbed', PROJECT, signatureOf(refused), tallyOf([refused]))]);
    await groups.add([target]);

    await sync.execute(PROJECT);

    const all = await groups.allOf(PROJECT);
    expect(all).toHaveLength(1);
    expect(all[0]?.eventCount).toBe(3);
    expect(all[0]?.services).toEqual(['billing', 'checkout']);
  });
});
