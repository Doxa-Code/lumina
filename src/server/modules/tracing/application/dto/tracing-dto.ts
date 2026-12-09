export interface GetServiceDependenciesInput {
  projectId: string;
  from: Date;
  to: Date;
}

export interface ListSpanLogsInput {
  projectId: string;
  traceId: string;
  spanId: string;
}

/** A log emitted inside a span. */
export interface SpanLog {
  id: string;
  traceId: string;
  spanId: string;
  serviceName: string;
  timestamp: Date;
  severityNumber: number;
  severityText: string | null;
  body: string | null;
  attributes: Record<string, unknown>;
}

export interface SpanLogsOutput {
  /** Oldest first, as the span emitted them. */
  logs: SpanLog[];
  /** True when the span had more logs than are shown. */
  truncated: boolean;
}
