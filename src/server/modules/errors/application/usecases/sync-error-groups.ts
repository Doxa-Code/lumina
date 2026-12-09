import { type Either, right } from '../../../../../shared/either.js';
import { ErrorGroup } from '../../domain/error-group.js';
import type { ErrorOccurrence } from '../../domain/error-occurrence.js';
import { tallyOf } from '../../domain/error-tally.js';
import type { ErrorFingerprints } from './error-fingerprints.js';
import type { ErrorGroupRepository } from './error-group-repository.js';
import type { ErrorOccurrences } from './error-occurrences.js';
import type { IdGenerator } from './id-generator.js';

const eventsOf = (group: ErrorGroup) =>
  JSON.stringify([group.eventCount, group.firstSeenAt.getTime(), group.lastSeenAt.getTime(), group.services]);

/**
 * Brings the error groups of a project up to date with its error occurrences: opens new ones, recounts the others.
 * Answers how many groups it opened or changed, and stores only those.
 */
export class SyncErrorGroups {
  constructor(
    private readonly groups: ErrorGroupRepository,
    private readonly occurrences: ErrorOccurrences,
    private readonly fingerprints: ErrorFingerprints,
    private readonly ids: IdGenerator,
  ) {}

  async execute(projectId: string): Promise<Either<never, { synced: number }>> {
    const [occurrences, existing] = await Promise.all([this.occurrences.of(projectId, null), this.groups.allOf(projectId)]);
    const groupOf = new Map(existing.flatMap((group) => group.fingerprints.map((fingerprint) => [fingerprint, group] as const)));

    const byFingerprint = new Map<string, ErrorOccurrence[]>();
    for (const occurrence of occurrences) {
      const fingerprint = this.fingerprints.of(occurrence);
      byFingerprint.set(fingerprint, [...(byFingerprint.get(fingerprint) ?? []), occurrence]);
    }

    const opened: ErrorGroup[] = [];
    const occurrencesOf = new Map<ErrorGroup, ErrorOccurrence[]>();
    for (const [fingerprint, ofFingerprint] of byFingerprint) {
      let group = groupOf.get(fingerprint);
      if (!group) {
        group = ErrorGroup.open(this.ids.next(), projectId, fingerprint, tallyOf(ofFingerprint));
        groupOf.set(fingerprint, group);
        opened.push(group);
      }
      occurrencesOf.set(group, [...(occurrencesOf.get(group) ?? []), ...ofFingerprint]);
    }

    const recounted: ErrorGroup[] = [];
    for (const [group, ofGroup] of occurrencesOf) {
      const before = eventsOf(group);
      group.record(tallyOf(ofGroup));
      if (!opened.includes(group) && eventsOf(group) !== before) recounted.push(group);
    }
    await this.groups.add(opened);
    await this.groups.recordEvents(recounted);
    return right({ synced: opened.length + recounted.length });
  }
}
