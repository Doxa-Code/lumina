import type { ListSpanLogsInput, SpanLogsOutput } from '../dto/tracing-dto.js';
import type { SpanLogs } from './span-logs.js';

/** How many logs the detail of a span shows. */
export const SPAN_LOGS_LIMIT = 100;

/** The logs emitted inside a span: from any span of a trace, straight to what it logged. */
export class ListSpanLogs {
  constructor(private readonly spanLogs: SpanLogs) {}

  async execute(input: ListSpanLogsInput): Promise<SpanLogsOutput> {
    // One more than shown tells whether the span had more.
    const logs = await this.spanLogs.of(input.projectId, input.traceId, input.spanId, SPAN_LOGS_LIMIT + 1);
    return { logs: logs.slice(0, SPAN_LOGS_LIMIT), truncated: logs.length > SPAN_LOGS_LIMIT };
  }
}
