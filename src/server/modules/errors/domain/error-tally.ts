import type { ErrorOccurrence } from './error-occurrence.js';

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
