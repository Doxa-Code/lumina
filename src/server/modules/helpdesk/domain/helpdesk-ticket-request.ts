/** The error group as the help desk is told about it. */
export interface HelpdeskErrorGroup {
  id: string;
  title: string;
  type: string | null;
  status: string;
  services: string[];
  occurrences: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  latestOccurrence: {
    traceId: string;
    serviceName: string;
    release: string | null;
    occurredAt: Date;
    message: string;
    stackTrace: string | null;
    endUser: string | null;
    sessionId: string | null;
  } | null;
}

/** The body of the signed request: the help desk turns it into a ticket and may answer its link (`ticketUrl`). */
export interface HelpdeskTicketRequest {
  event: 'error_group.sent';
  sentAt: string;
  projectId: string;
  note: string | null;
  errorGroup: {
    id: string;
    title: string;
    type: string | null;
    status: string;
    services: string[];
    occurrences: number;
    firstSeenAt: string;
    lastSeenAt: string;
    url: string | null;
  };
  latestOccurrence: {
    traceId: string;
    serviceName: string;
    release: string | null;
    occurredAt: string;
    message: string;
    stackTrace: string | null;
    endUser: string | null;
    sessionId: string | null;
    traceUrl: string | null;
    endUserUrl: string | null;
    sessionUrl: string | null;
  } | null;
}

const STACK_TRACE_MAX_LENGTH = 8000;

/** What Tracklime sends to the help desk, with links back to the screens where the support team reads more. */
export function ticketRequestOf(projectId: string, errorGroup: HelpdeskErrorGroup, note: string | null, appUrl: string | null, sentAt: Date): HelpdeskTicketRequest {
  const link = (path: string) => (appUrl ? `${appUrl.replace(/\/+$/, '')}${path}` : null);
  const occurrence = errorGroup.latestOccurrence;
  return {
    event: 'error_group.sent',
    sentAt: sentAt.toISOString(),
    projectId,
    note: note?.trim() ? note.trim() : null,
    errorGroup: {
      id: errorGroup.id,
      title: errorGroup.title,
      type: errorGroup.type,
      status: errorGroup.status,
      services: errorGroup.services,
      occurrences: errorGroup.occurrences,
      firstSeenAt: errorGroup.firstSeenAt.toISOString(),
      lastSeenAt: errorGroup.lastSeenAt.toISOString(),
      url: link(`/error-groups/${errorGroup.id}`),
    },
    latestOccurrence: occurrence && {
      traceId: occurrence.traceId,
      serviceName: occurrence.serviceName,
      release: occurrence.release,
      occurredAt: occurrence.occurredAt.toISOString(),
      message: occurrence.message,
      stackTrace: occurrence.stackTrace?.slice(0, STACK_TRACE_MAX_LENGTH) ?? null,
      endUser: occurrence.endUser,
      sessionId: occurrence.sessionId,
      traceUrl: link(`/traces/${occurrence.traceId}`),
      endUserUrl: occurrence.endUser ? link(`/end-users/${encodeURIComponent(occurrence.endUser)}`) : null,
      sessionUrl: occurrence.sessionId ? link(`/sessions/${encodeURIComponent(occurrence.sessionId)}`) : null,
    },
  };
}
