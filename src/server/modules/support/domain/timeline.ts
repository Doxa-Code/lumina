/** A request the subject made: the trace, told by its first span. */
export interface TimelineRequest {
  traceId: string;
  name: string;
  serviceName: string;
  startedAt: Date;
  durationMs: number;
  failed: boolean;
  statusMessage: string | null;
}

export interface TimelineLog {
  id: string;
  timestamp: Date;
  severityNumber: number;
  severityText: string | null;
  body: string | null;
  serviceName: string;
  traceId: string | null;
}

export type TimelineEntry = ({ kind: 'request' } & TimelineRequest) | ({ kind: 'log' } & TimelineLog);

export interface TimelineSummary {
  firstSeenAt: Date | null;
  lastSeenAt: Date | null;
  requestCount: number;
  failedRequestCount: number;
  errorLogCount: number;
  services: string[];
}

export interface Timeline {
  entries: TimelineEntry[];
  summary: TimelineSummary;
}

/** OpenTelemetry severity numbers from 17 up are ERROR and FATAL. */
const ERROR_SEVERITY = 17;

const momentOf = (entry: TimelineEntry) => (entry.kind === 'request' ? entry.startedAt : entry.timestamp);

/** What happened to the subject, most recent first, with the numbers the support team asks first. */
export function buildTimeline(requests: readonly TimelineRequest[], logs: readonly TimelineLog[]): Timeline {
  const entries: TimelineEntry[] = [
    ...requests.map((request) => ({ kind: 'request' as const, ...request })),
    ...logs.map((log) => ({ kind: 'log' as const, ...log })),
  ].sort((a, b) => momentOf(b).getTime() - momentOf(a).getTime());

  const moments = entries.map((entry) => momentOf(entry).getTime());
  return {
    entries,
    summary: {
      firstSeenAt: moments.length > 0 ? new Date(Math.min(...moments)) : null,
      lastSeenAt: moments.length > 0 ? new Date(Math.max(...moments)) : null,
      requestCount: requests.length,
      failedRequestCount: requests.filter((request) => request.failed).length,
      errorLogCount: logs.filter((log) => log.severityNumber >= ERROR_SEVERITY).length,
      services: [...new Set(entries.map((entry) => entry.serviceName))].sort(),
    },
  };
}
