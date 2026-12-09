import type { ErrorOccurrenceDetail } from '../../domain/error-occurrence-detail.js';

/** An error group with what the support team needs to act on it: the latest occurrence, its user and stack. */
export interface ErrorGroupBrief {
  id: string;
  title: string;
  type: string | null;
  status: string;
  services: string[];
  occurrences: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  latestOccurrence: ErrorOccurrenceDetail | null;
}
