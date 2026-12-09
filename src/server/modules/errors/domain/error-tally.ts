import type { ErrorOccurrence, IdenticalOccurrences } from './error-occurrence.js';

/** What a set of occurrences of the same error tells: how many, when, where, and how the first one read. */
export interface ErrorTally {
  readonly count: number;
  readonly firstSeenAt: Date;
  readonly lastSeenAt: Date;
  readonly services: readonly string[];
  readonly firstType: string;
  readonly firstMessage: string;
}

/** The tally of a non-empty list of occurrences. */
export function tallyOf(occurrences: readonly [ErrorOccurrence, ...ErrorOccurrence[]] | readonly ErrorOccurrence[]): ErrorTally {
  const [head, ...rest] = occurrences as readonly [ErrorOccurrence, ...ErrorOccurrence[]];
  let first = head;
  let lastSeenAt = head.occurredAt;
  const services = new Set([head.serviceName]);
  for (const occurrence of rest) {
    if (occurrence.occurredAt < first.occurredAt) first = occurrence;
    if (occurrence.occurredAt > lastSeenAt) lastSeenAt = occurrence.occurredAt;
    services.add(occurrence.serviceName);
  }
  return {
    count: occurrences.length,
    firstSeenAt: first.occurredAt,
    lastSeenAt,
    services: [...services].sort(),
    firstType: first.type,
    firstMessage: first.message,
  };
}

/** The tally of a non-empty list of identical occurrences, each read as one batch instead of one by one. */
export function tallyOfIdentical(batches: readonly IdenticalOccurrences[]): ErrorTally {
  const [head, ...rest] = batches as readonly [IdenticalOccurrences, ...IdenticalOccurrences[]];
  let first = head;
  let count = head.count;
  let lastSeenAt = head.lastSeenAt;
  const services = new Set([head.serviceName]);
  for (const batch of rest) {
    if (batch.firstSeenAt < first.firstSeenAt) first = batch;
    if (batch.lastSeenAt > lastSeenAt) lastSeenAt = batch.lastSeenAt;
    count += batch.count;
    services.add(batch.serviceName);
  }
  return {
    count,
    firstSeenAt: first.firstSeenAt,
    lastSeenAt,
    services: [...services].sort(),
    firstType: first.type,
    firstMessage: first.message,
  };
}
