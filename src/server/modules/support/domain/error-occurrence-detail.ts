import { TimelineSubject } from './timeline-subject.js';

/** A span that ended with the ERROR status, as it is stored. */
export interface ErrorSpanRecord {
  traceId: string;
  spanId: string;
  serviceName: string;
  serviceVersion: string | null;
  name: string;
  statusMessage: string | null;
  startTime: Date;
  attributes: unknown;
  resourceAttributes: unknown;
  events: unknown;
}

/** What the support team needs from the latest time an error happened: who, where, which release and the stack. */
export interface ErrorOccurrenceDetail {
  traceId: string;
  spanId: string;
  serviceName: string;
  release: string | null;
  occurredAt: Date;
  type: string | null;
  message: string;
  stackTrace: string | null;
  endUser: string | null;
  sessionId: string | null;
}

type Attributes = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Attributes => typeof value === 'object' && value !== null && !Array.isArray(value);
const textOf = (attributes: Attributes, key: string): string | null => {
  const value = attributes[key];
  return (typeof value === 'string' && value.trim() !== '') || typeof value === 'number' ? String(value) : null;
};

function exceptionEventAttributes(events: unknown): Attributes {
  if (!Array.isArray(events)) return {};
  const exception = events.find((event) => isRecord(event) && event.name === 'exception');
  return isRecord(exception) && isRecord(exception.attributes) ? exception.attributes : {};
}

/** Reads the occurrence from the span: exception attributes first on the span, then on its exception event. */
export function errorOccurrenceDetailOf(span: ErrorSpanRecord): ErrorOccurrenceDetail {
  const own = isRecord(span.attributes) ? span.attributes : {};
  const resource = isRecord(span.resourceAttributes) ? span.resourceAttributes : {};
  const exception = exceptionEventAttributes(span.events);
  const exceptionText = (key: string) => textOf(own, key) ?? textOf(exception, key);
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    serviceName: span.serviceName,
    release: span.serviceVersion ?? textOf(resource, 'service.version'),
    occurredAt: span.startTime,
    type: exceptionText('exception.type'),
    message: exceptionText('exception.message') ?? (span.statusMessage || span.name),
    stackTrace: exceptionText('exception.stacktrace'),
    endUser: TimelineSubject.endUserOf(own) ?? TimelineSubject.endUserOf(resource),
    sessionId: textOf(own, 'session.id') ?? textOf(resource, 'session.id'),
  };
}
