/** A log as it arrives from OTLP, before it is stored. Attributes are JSON objects. */
export interface LogRecord {
  serviceName: string;
  serviceNamespace: string | null;
  traceId: string | null;
  spanId: string | null;
  timestamp: Date;
  observedTimestamp: Date;
  severityNumber: number;
  severityText: string;
  body: string;
  attributes: Record<string, unknown>;
  resourceAttributes: Record<string, unknown>;
}

/**
 * A structured log: an application that prints one JSON object per line (or sends a map body) gets its
 * fields searchable like attributes. An attribute sent with the log wins over a body field of the same key.
 */
export function withStructuredBody(record: LogRecord): LogRecord {
  const fields = jsonObjectOf(record.body);
  if (!fields) return record;
  return { ...record, attributes: { ...fields, ...record.attributes } };
}

function jsonObjectOf(body: string): Record<string, unknown> | null {
  const text = body.trim();
  if (!text.startsWith('{') || !text.endsWith('}')) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
