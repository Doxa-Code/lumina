/** One time an error happened: a span that ended with the ERROR status. */
export interface ErrorOccurrence {
  readonly serviceName: string;
  readonly type: string;
  readonly message: string;
  readonly occurredAt: Date;
}

/** What tells one error from another: the service, the type and the message. */
export type ErrorWording = Pick<ErrorOccurrence, 'serviceName' | 'type' | 'message'>;

/** The occurrences of an error that read exactly the same: how many there are and when the first and the last happened. */
export interface IdenticalOccurrences extends ErrorWording {
  readonly count: number;
  readonly firstSeenAt: Date;
  readonly lastSeenAt: Date;
}

/** What an error occurrence is read from: a span with the ERROR status, as OpenTelemetry sends it. */
export interface ErrorSpan {
  readonly serviceName: string;
  readonly name: string;
  readonly statusMessage: string | null;
  readonly startTime: Date;
  readonly attributes: unknown;
  readonly events: unknown;
}

const UNKNOWN_SERVICE = 'unknown';
const DEFAULT_TYPE = 'Error';
/** Only the start of a message tells errors apart; the rest is usually data. */
const SIGNED_MESSAGE_LENGTH = 200;

type Attributes = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Attributes => typeof value === 'object' && value !== null && !Array.isArray(value);
const textOf = (attributes: Attributes, key: string): string | null =>
  attributes[key] === undefined || attributes[key] === null ? null : String(attributes[key]);

function exceptionAttributesOf(events: unknown): Attributes {
  if (!Array.isArray(events)) return {};
  const exception = events.find((event) => isRecord(event) && event.name === 'exception');
  return isRecord(exception) && isRecord(exception.attributes) ? exception.attributes : {};
}

export function errorOccurrenceOf(span: ErrorSpan): ErrorOccurrence {
  const own = isRecord(span.attributes) ? span.attributes : {};
  const fromEvent = exceptionAttributesOf(span.events);
  return {
    serviceName: span.serviceName || UNKNOWN_SERVICE,
    type: textOf(own, 'exception.type') ?? textOf(fromEvent, 'exception.type') ?? DEFAULT_TYPE,
    message:
      textOf(own, 'exception.message') ?? textOf(fromEvent, 'exception.message') ?? (span.statusMessage || span.name || 'Unknown error'),
    occurredAt: span.startTime,
  };
}

/**
 * What makes occurrences the same error: the service, the type and the message without the parts that change
 * from one occurrence to the next (ids, timestamps, numbers). The fingerprint of an error group is the hash of it.
 */
export function signatureOf(occurrence: ErrorWording): string {
  const message = occurrence.message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<UUID>')
    .replace(/\b\d{10,13}\b/g, '<TIMESTAMP>')
    .replace(/\b\d+\b/g, '<NUM>')
    .slice(0, SIGNED_MESSAGE_LENGTH);
  return `${occurrence.serviceName}:${occurrence.type}:${message}`;
}
