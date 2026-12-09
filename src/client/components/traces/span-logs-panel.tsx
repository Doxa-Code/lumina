import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { getSeverityColor } from '../../lib/utils';
import { Notice } from '../ui/notice';
import { spanLogTime } from './trace-time';

interface SpanLogsPanelProps {
  traceId: string;
  spanId: string;
}

/** The logs emitted inside a span, oldest first: from the span straight to what it logged. */
export function SpanLogsPanel({ traceId, spanId }: SpanLogsPanelProps) {
  const spanLogs = trpc.spans.logs.useQuery({ traceId, spanId });

  if (spanLogs.isLoading) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Loading logs...</p>;
  }
  if (spanLogs.error) {
    return <Notice tone="error">{errorMessageOf(spanLogs.error)}</Notice>;
  }
  if (!spanLogs.data || spanLogs.data.logs.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">
        <p className="text-sm">No logs were emitted inside this span</p>
        <p className="mt-1 text-xs">Logs show up here when they carry this span's trace id and span id.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <ol className="space-y-2" aria-label="Logs of this span">
        {spanLogs.data.logs.map((log) => (
          <li key={log.id} className="overflow-hidden rounded-lg border bg-background p-3">
            <div className="mb-1 flex items-center gap-2 text-xs">
              <span className="font-mono text-muted-foreground">{spanLogTime(log.timestamp.toISOString())}</span>
              <span className={`font-medium ${getSeverityColor(log.severityNumber)}`}>{log.severityText || 'INFO'}</span>
              <span className="truncate text-muted-foreground">{log.serviceName}</span>
            </div>
            <p className="whitespace-pre-wrap break-words font-mono text-xs">{log.body ?? ''}</p>
          </li>
        ))}
      </ol>
      {spanLogs.data.truncated && (
        <p className="text-xs text-muted-foreground">Showing the first {spanLogs.data.logs.length} logs of this span.</p>
      )}
    </div>
  );
}
