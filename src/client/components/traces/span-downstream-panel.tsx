import { formatDuration } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { type DownstreamSpan, spanDownstream } from './span-downstream';

interface SpanDownstreamPanelProps {
  /** Every span of the trace. */
  spans: readonly DownstreamSpan[];
  spanId: string;
  onSelectSpan: (spanId: string) => void;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The effects downstream of a span: what it led to, with a jump to the slowest span and to where a failure started. */
export function SpanDownstreamPanel({ spans, spanId, onSelectSpan }: SpanDownstreamPanelProps) {
  const downstream = spanDownstream(spans, spanId);

  return (
    <section aria-labelledby="span-downstream-title" className="mb-4 rounded-lg border bg-background p-3">
      <h3 id="span-downstream-title" className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Downstream
      </h3>
      {downstream.spanCount === 0 ? (
        <p className="text-sm text-muted-foreground">No spans below this span</p>
      ) : (
        <div className="space-y-2 text-sm">
          <p>
            {plural(downstream.spanCount, 'span')} · {plural(downstream.services.length, 'service')} ·{' '}
            <span className={downstream.errorCount > 0 ? 'text-destructive' : undefined}>{downstream.errorCount} failed</span>
          </p>
          <div className="flex flex-wrap gap-1">
            {downstream.services.map((service) => (
              <Badge key={service}>{service}</Badge>
            ))}
          </div>
          {downstream.failureOrigin && (
            <DownstreamJump label="Failure started at" span={downstream.failureOrigin} tone="error" onSelectSpan={onSelectSpan} />
          )}
          {downstream.slowest && <DownstreamJump label="Slowest" span={downstream.slowest} onSelectSpan={onSelectSpan} />}
        </div>
      )}
    </section>
  );
}

interface DownstreamJumpProps {
  label: string;
  span: DownstreamSpan;
  tone?: 'error';
  onSelectSpan: (spanId: string) => void;
}

function DownstreamJump({ label, span, tone, onSelectSpan }: DownstreamJumpProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
      <Button
        variant="link"
        size="sm"
        className={`h-auto min-w-0 px-0 font-sans normal-case tracking-normal ${tone === 'error' ? 'text-destructive' : ''}`}
        onClick={() => onSelectSpan(span.spanId)}
        title={`Open ${span.name}`}
      >
        <span className="truncate">{span.name}</span>
      </Button>
      <span className="shrink-0 text-xs text-muted-foreground">
        {span.serviceName} · {formatDuration(span.durationMs ?? 0)}
      </span>
    </div>
  );
}
