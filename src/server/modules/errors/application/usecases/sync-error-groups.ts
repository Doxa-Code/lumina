import { type Either, right } from '../../../../../shared/either.js';
import { ErrorGroup } from '../../domain/error-group.js';
import type { IdenticalOccurrences } from '../../domain/error-occurrence.js';
import { tallyOfIdentical } from '../../domain/error-tally.js';
import type { ErrorFingerprints } from './error-fingerprints.js';
import type { ErrorGroupRepository } from './error-group-repository.js';
import type { ErrorOccurrences } from './error-occurrences.js';
import type { IdGenerator } from './id-generator.js';

const eventsOf = (group: ErrorGroup) =>
  JSON.stringify([group.eventCount, group.firstSeenAt.getTime(), group.lastSeenAt.getTime(), group.services]);

/** Adds the values to the list kept under the key, starting the list when the key is new. */
function append<K, V>(lists: Map<K, V[]>, key: K, values: readonly V[]): void {
  const list = lists.get(key) ?? [];
  for (const value of values) list.push(value);
  lists.set(key, list);
}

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
    const [identical, existing] = await Promise.all([this.occurrences.identicalOf(projectId), this.groups.allOf(projectId)]);
    const groupOf = new Map(existing.flatMap((group) => group.fingerprints.map((fingerprint) => [fingerprint, group] as const)));

    const byFingerprint = new Map<string, IdenticalOccurrences[]>();
    for (const batch of identical) append(byFingerprint, this.fingerprints.of(batch), [batch]);

    const opened = new Set<ErrorGroup>();
    const occurrencesOf = new Map<ErrorGroup, IdenticalOccurrences[]>();
    for (const [fingerprint, ofFingerprint] of byFingerprint) {
      let group = groupOf.get(fingerprint);
      if (!group) {
        group = ErrorGroup.open(this.ids.next(), projectId, fingerprint, tallyOfIdentical(ofFingerprint));
        groupOf.set(fingerprint, group);
        opened.add(group);
      }
      append(occurrencesOf, group, ofFingerprint);
    }

    const recounted: ErrorGroup[] = [];
    for (const [group, ofGroup] of occurrencesOf) {
      const before = eventsOf(group);
      group.record(tallyOfIdentical(ofGroup));
      if (!opened.has(group) && eventsOf(group) !== before) recounted.push(group);
    }
    await this.groups.add([...opened]);
    await this.groups.recordEvents(recounted);
    return right({ synced: opened.size + recounted.length });
  }
}
