import type { ErrorSpanRecord } from '../../domain/error-occurrence-detail.js';

export interface ErrorGroupRecord {
  id: string;
  title: string;
  type: string | null;
  status: string;
  services: string[];
  occurrences: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

/** The error groups of a project and the spans they were grouped from. */
export interface ErrorGroupBriefs {
  find(projectId: string, errorGroupId: string): Promise<ErrorGroupRecord | null>;
  /** The most recent error span of the group: in its services, up to its last occurrence, with its title as message. */
  latestErrorSpan(projectId: string, errorGroup: ErrorGroupRecord): Promise<ErrorSpanRecord | null>;
}
