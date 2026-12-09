import { ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { cn, formatDuration } from '../../lib/utils';
import { TraceCanvas } from './trace-canvas';
import { traceRowTime } from './trace-time';

export type TraceSummary = RouterOutputs['traces']['list'][number];

const COLUMNS = 'grid grid-cols-[1.5rem_10rem_minmax(14rem,1fr)_5rem_7rem_7rem] items-center gap-4 px-4';

interface TraceListProps {
  traces: TraceSummary[];
  isLoading: boolean;
  emptyMessage: string;
  openTraceId: string | null;
  onToggle: (traceId: string) => void;
  onCopySuccess?: () => void;
}

/** The trace a row opens: fetched when the row opens, drawn as a graph right under it. */
function OpenTrace({ summary, onCopySuccess }: { summary: TraceSummary; onCopySuccess?: () => void }) {
  const { data: trace, isLoading, isError } = trpc.traces.get.useQuery({ traceId: summary.traceId });

  if (isLoading) {
    return (
      <p className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin motion-reduce:animate-none" /> Loading trace...
      </p>
    );
  }
  if (isError || !trace) {
    return (
      <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        {isError ? 'Could not load this trace. Try again.' : 'This trace has no spans anymore.'}
      </p>
    );
  }
  return (
    <TraceCanvas
      entry={summary.name}
      startTime={trace.startTime}
      spans={trace.spans}
      pageHref={`/traces/${trace.traceId}`}
      onCopySuccess={onCopySuccess}
      className="h-[560px]"
    />
  );
}

/** A list of traces in which a row opens its trace in place, as a graph, instead of leaving the list. */
export function TraceList({ traces, isLoading, emptyMessage, openTraceId, onToggle, onCopySuccess }: TraceListProps) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className={cn(COLUMNS, 'border-b py-3 font-sans text-xs font-medium text-muted-foreground')}>
          <span />
          <span>Timestamp (UTC)</span>
          <span>Entry</span>
          <span>Spans</span>
          <span>Duration</span>
          <span>Issues</span>
        </div>

        {isLoading ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading traces...</p>
        ) : traces.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ul>
            {traces.map((trace) => {
              const open = trace.traceId === openTraceId;
              return (
                <li key={trace.traceId} className="border-b last:border-b-0">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-expanded={open}
                    onClick={() => onToggle(trace.traceId)}
                    className={cn(
                      COLUMNS,
                      'h-auto w-full justify-items-start border-0 py-3 text-left font-sans text-sm font-normal normal-case tracking-normal',
                      open && 'bg-accent/40',
                    )}
                  >
                    <ChevronRight
                      className={cn('h-4 w-4 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-90')}
                    />
                    <span className="text-muted-foreground">{traceRowTime(trace.startTime)}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate border-l-2 border-primary pl-2 font-medium">{trace.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{trace.serviceName}</span>
                    </span>
                    <span className="font-mono text-muted-foreground">{trace.spanCount}</span>
                    <span className="font-mono text-muted-foreground">{formatDuration(trace.durationMs || 0)}</span>
                    {trace.errorCount > 0 ? (
                      <span className="text-destructive">
                        {trace.errorCount} {trace.errorCount === 1 ? 'error' : 'errors'}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </Button>
                  {open && (
                    <div className="px-4 pb-4">
                      <OpenTrace summary={trace} onCopySuccess={onCopySuccess} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
