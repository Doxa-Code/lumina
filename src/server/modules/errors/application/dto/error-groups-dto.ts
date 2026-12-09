import type { ErrorGroupStatus } from '../../../../../shared/error-groups.js';

export interface ErrorGroupView {
  id: string;
  title: string;
  type: string | null;
  services: string[];
  eventCount: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  status: ErrorGroupStatus;
  assigneeId: string | null;
  /** Occurrences per hour in the last 24 hours, oldest hour first. */
  histogram: number[];
}

export interface ErrorGroupPage {
  items: ErrorGroupView[];
  total: number;
  page: number;
  pageCount: number;
}

export interface AssigneeView {
  id: string;
  name: string;
  email: string;
}

export interface ErrorsOverview {
  countByStatus: Record<ErrorGroupStatus, number>;
  services: string[];
  assignees: AssigneeView[];
  /** Error occurrences in the last 24 hours. */
  eventsLast24h: number;
  /** Error occurrences in the 24 hours before those. */
  eventsPrevious24h: number;
  /** How much the last 24 hours moved from the 24 hours before, in percent; null when there was nothing before. */
  change: number | null;
  /** Error occurrences per hour in the last 24 hours, oldest hour first. */
  histogram: number[];
}
