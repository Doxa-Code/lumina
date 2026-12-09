import type { TimelineEntry, TimelineSummary } from '../../domain/timeline.js';
import type { TimelineSubjectKind } from '../../domain/timeline-subject.js';

export interface GetTimelineInput {
  projectId: string;
  kind: TimelineSubjectKind;
  identifier: string;
  /** Default: the last 7 days. */
  from?: Date;
  to?: Date;
}

export interface TimelineOutput {
  kind: TimelineSubjectKind;
  identifier: string;
  from: Date;
  to: Date;
  summary: TimelineSummary;
  entries: TimelineEntry[];
  /** True when the period had more requests or logs than a timeline shows. */
  truncated: boolean;
}

export interface EndUserActivity {
  identifier: string;
  lastSeenAt: Date;
  requestCount: number;
  failedRequestCount: number;
}
