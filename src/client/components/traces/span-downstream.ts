/** What the downstream of a span needs from each span of the trace. */
export interface DownstreamSpan {
  spanId: string;
  parentSpanId?: string | null;
  serviceName: string;
  name: string;
  durationMs?: number | null;
  statusCode: string;
}

export interface SpanDownstream {
  /** Spans below the span: children, grandchildren and so on. */
  spanCount: number;
  /** Services of those spans, in alphabetical order. */
  services: string[];
  errorCount: number;
  slowest: DownstreamSpan | null;
  /** The deepest failed span below: where the failure started before it reached the span. */
  failureOrigin: DownstreamSpan | null;
}

/** The effects downstream of a span: what it led to in its trace. */
export function spanDownstream(spans: readonly DownstreamSpan[], spanId: string): SpanDownstream {
  const children = new Map<string, DownstreamSpan[]>();
  for (const span of spans) {
    if (!span.parentSpanId) continue;
    children.set(span.parentSpanId, [...(children.get(span.parentSpanId) ?? []), span]);
  }

  const services = new Set<string>();
  let spanCount = 0;
  let errorCount = 0;
  let slowest: DownstreamSpan | null = null;
  let failureOrigin: { span: DownstreamSpan; depth: number } | null = null;
  // The span itself counts as visited, so a span naming an ancestor as its parent cannot loop.
  const visited = new Set([spanId]);
  const pending = (children.get(spanId) ?? []).map((span) => ({ span, depth: 1 }));

  while (pending.length > 0) {
    const { span, depth } = pending.shift()!;
    if (visited.has(span.spanId)) continue;
    visited.add(span.spanId);

    spanCount += 1;
    services.add(span.serviceName);
    if ((span.durationMs ?? 0) > (slowest?.durationMs ?? -1)) slowest = span;
    if (span.statusCode === 'ERROR') {
      errorCount += 1;
      if (!failureOrigin || depth > failureOrigin.depth) failureOrigin = { span, depth };
    }
    for (const child of children.get(span.spanId) ?? []) pending.push({ span: child, depth: depth + 1 });
  }

  return { spanCount, services: [...services].sort(), errorCount, slowest, failureOrigin: failureOrigin?.span ?? null };
}
