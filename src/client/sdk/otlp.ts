/** The OTLP/JSON the Tracklime endpoints read, built from what the browser SDK records. */

export type AttributeValue = string | number | boolean;
export type Attributes = Record<string, AttributeValue | null | undefined>;

export interface RecordedError {
  type: string;
  message: string;
  stack: string | null;
}

export interface RecordedSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: 'internal' | 'client';
  startMs: number;
  endMs: number;
  attributes: Attributes;
  failed: boolean;
  statusMessage?: string;
  /** An exception, sent as the OpenTelemetry `exception` event of the span. */
  error?: RecordedError;
}

export type Severity = 'debug' | 'info' | 'warn' | 'error';

export interface RecordedLog {
  timeMs: number;
  severity: Severity;
  message: string;
  attributes: Attributes;
  traceId?: string;
  spanId?: string;
}

interface OtlpValue {
  stringValue?: string;
  intValue?: string;
  doubleValue?: number;
  boolValue?: boolean;
}

const SPAN_KIND = { internal: 1, client: 3 } as const;
const SEVERITY_NUMBER: Record<Severity, number> = { debug: 5, info: 9, warn: 13, error: 17 };
const SEVERITY_TEXT: Record<Severity, string> = { debug: 'DEBUG', info: 'INFO', warn: 'WARN', error: 'ERROR' };

const nanos = (ms: number) => `${Math.round(ms * 1_000_000)}`;

function valueOf(value: AttributeValue): OtlpValue {
  if (typeof value === 'boolean') return { boolValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  return { stringValue: value };
}

/** Attributes as OTLP key-values; null and undefined are left out. */
export function otlpAttributes(attributes: Attributes) {
  return Object.entries(attributes).flatMap(([key, value]) => (value === null || value === undefined ? [] : [{ key, value: valueOf(value) }]));
}

export function toOtlpTraces(resource: Attributes, spans: readonly RecordedSpan[]) {
  return {
    resourceSpans: [
      {
        resource: { attributes: otlpAttributes(resource) },
        scopeSpans: [
          {
            scope: { name: 'tracklime-browser' },
            spans: spans.map((span) => ({
              traceId: span.traceId,
              spanId: span.spanId,
              ...(span.parentSpanId ? { parentSpanId: span.parentSpanId } : {}),
              name: span.name,
              kind: SPAN_KIND[span.kind],
              startTimeUnixNano: nanos(span.startMs),
              endTimeUnixNano: nanos(span.endMs),
              attributes: otlpAttributes(span.attributes),
              events: span.error
                ? [
                    {
                      name: 'exception',
                      timeUnixNano: nanos(span.endMs),
                      attributes: otlpAttributes({
                        'exception.type': span.error.type,
                        'exception.message': span.error.message,
                        'exception.stacktrace': span.error.stack,
                      }),
                    },
                  ]
                : [],
              status: span.failed ? { code: 2, message: span.statusMessage ?? span.error?.message ?? '' } : { code: 0 },
            })),
          },
        ],
      },
    ],
  };
}

export function toOtlpLogs(resource: Attributes, logs: readonly RecordedLog[]) {
  return {
    resourceLogs: [
      {
        resource: { attributes: otlpAttributes(resource) },
        scopeLogs: [
          {
            scope: { name: 'tracklime-browser' },
            logRecords: logs.map((log) => ({
              timeUnixNano: nanos(log.timeMs),
              severityNumber: SEVERITY_NUMBER[log.severity],
              severityText: SEVERITY_TEXT[log.severity],
              body: { stringValue: log.message },
              attributes: otlpAttributes(log.attributes),
              ...(log.traceId ? { traceId: log.traceId } : {}),
              ...(log.spanId ? { spanId: log.spanId } : {}),
            })),
          },
        ],
      },
    ],
  };
}
