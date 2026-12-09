import type { TimelineLog, TimelineRequest } from '../../domain/timeline.js';
import type { EndUserActivity } from '../dto/timeline-dto.js';

export interface Period {
  from: Date;
  to: Date;
}

/** Where telemetry carries the subject: any of these attributes with this value. */
export interface SubjectAttributes {
  attributeKeys: readonly string[];
  identifier: string;
}

/** The telemetry the support team reads: what one end user or browser session went through. */
export interface SupportTelemetry {
  requestsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineRequest[]>;
  logsOf(projectId: string, subject: SubjectAttributes, period: Period, limit: number): Promise<TimelineLog[]>;
  /** End users seen since the moment, the most recently seen first. */
  recentEndUsers(projectId: string, since: Date, limit: number): Promise<EndUserActivity[]>;
}
