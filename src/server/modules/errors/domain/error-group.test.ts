import { describe, expect, it } from 'vitest';
import type { ErrorOccurrence } from './error-occurrence.js';
import { ErrorGroup } from './error-group.js';
import { tallyOf } from './error-tally.js';

const occurrence = (iso: string, serviceName = 'checkout', message = 'boom'): ErrorOccurrence => ({
  serviceName,
  type: 'TypeError',
  message,
  occurredAt: new Date(iso),
});

const group = (id: string, fingerprint: string, occurrences: ErrorOccurrence[]) =>
  ErrorGroup.open(id, 'project-1', fingerprint, tallyOf(occurrences));

describe('error group', () => {
  it('opens active and unassigned, titled after its first occurrence, with what its occurrences tell', () => {
    const opened = group('g1', 'fp1', [
      occurrence('2026-12-08T10:00:00Z', 'checkout', 'second'),
      occurrence('2026-12-07T10:00:00Z', 'billing', 'first'),
    ]);

    expect(opened.status).toBe('active');
    expect(opened.assigneeId).toBeNull();
    expect(opened.title).toBe('first');
    expect(opened.type).toBe('TypeError');
    expect(opened.eventCount).toBe(2);
    expect(opened.firstSeenAt).toEqual(new Date('2026-12-07T10:00:00Z'));
    expect(opened.lastSeenAt).toEqual(new Date('2026-12-08T10:00:00Z'));
    expect(opened.services).toEqual(['billing', 'checkout']);
    expect(opened.fingerprints).toEqual(['fp1']);
  });

  it('records the occurrences of its fingerprints as its events, replacing the previous count', () => {
    const recorded = group('g1', 'fp1', [occurrence('2026-12-07T10:00:00Z')]);

    recorded.record(tallyOf([occurrence('2026-12-06T10:00:00Z'), occurrence('2026-12-08T10:00:00Z', 'billing')]));

    expect(recorded.eventCount).toBe(2);
    expect(recorded.firstSeenAt).toEqual(new Date('2026-12-06T10:00:00Z'));
    expect(recorded.lastSeenAt).toEqual(new Date('2026-12-08T10:00:00Z'));
    expect(recorded.services).toEqual(['billing', 'checkout']);
  });

  it('changes status and assignee', () => {
    const changed = group('g1', 'fp1', [occurrence('2026-12-07T10:00:00Z')]);

    changed.changeStatus('resolved');
    changed.assignTo('user-1');
    expect(changed.status).toBe('resolved');
    expect(changed.assigneeId).toBe('user-1');

    changed.assignTo(null);
    expect(changed.assigneeId).toBeNull();
  });

  it('absorbs other groups: their fingerprints, events, time span and services become its own', () => {
    const target = group('g1', 'fp1', [occurrence('2026-12-07T10:00:00Z')]);
    const older = group('g2', 'fp2', [occurrence('2026-12-01T10:00:00Z', 'billing'), occurrence('2026-12-02T10:00:00Z')]);
    const newer = group('g3', 'fp3', [occurrence('2026-12-08T09:00:00Z', 'search')]);
    newer.absorb([group('g4', 'fp4', [occurrence('2026-12-08T08:00:00Z')])]);

    target.absorb([older, newer]);

    expect(target.fingerprints).toEqual(['fp1', 'fp2', 'fp3', 'fp4']);
    expect(target.eventCount).toBe(5);
    expect(target.firstSeenAt).toEqual(new Date('2026-12-01T10:00:00Z'));
    expect(target.lastSeenAt).toEqual(new Date('2026-12-08T09:00:00Z'));
    expect(target.services).toEqual(['billing', 'checkout', 'search']);
  });

  it('never absorbs itself', () => {
    const target = group('g1', 'fp1', [occurrence('2026-12-07T10:00:00Z')]);

    target.absorb([target]);

    expect(target.fingerprints).toEqual(['fp1']);
    expect(target.eventCount).toBe(1);
  });
});
