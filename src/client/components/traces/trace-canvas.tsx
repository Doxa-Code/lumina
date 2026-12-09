import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Lock, LockOpen, Scan, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import { SpanDetail } from './SpanDetail';
import { TraceTree, type TraceSpan } from './TraceTree';
import { layoutTraceTree, TRACE_NODE_SIZE } from './trace-tree-layout';
import { fitZoom, MAX_ZOOM, MIN_ZOOM, zoomIn, zoomOut } from './trace-canvas-zoom';
import { traceTimestamp } from './trace-time';

/** Room around the graph inside the canvas, in pixels. */
const PADDING = 40;
/** Room above the graph for the entry and the start time. */
const HEADER_ROOM = 40;

interface TraceCanvasProps {
  /** The entry of the trace: its root span name. */
  entry: string;
  startTime: string;
  spans: TraceSpan[];
  /** Where the trace page is, for the "open" button; left out on the trace page itself. */
  pageHref?: string;
  onCopySuccess?: () => void;
  className?: string;
}

function CanvasControl({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="h-8 w-8 border-0 text-muted-foreground hover:text-foreground"
    >
      {children}
    </Button>
  );
}

/**
 * An open trace: its entry and start time, the span graph on a dotted canvas that can be dragged,
 * zoomed and fitted, and the detail of the span clicked on the side.
 */
export function TraceCanvas({ entry, startTime, spans, pageHref, onCopySuccess, className }: TraceCanvasProps) {
  const layout = useMemo(() => layoutTraceTree(spans), [spans]);
  const [zoom, setZoom] = useState(1);
  const [locked, setLocked] = useState(false);
  const [selectedSpanId, setSelectedSpanId] = useState<string>();
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const selectedSpan = spans.find((span) => span.spanId === selectedSpanId);

  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Open with the root of the trace in view: centred across, at the top.
  useLayoutEffect(() => {
    const view = viewport.current;
    const root = layout.nodes.find((node) => node.y === 0);
    if (!view || !root) return;
    view.scrollLeft = PADDING + (root.x + TRACE_NODE_SIZE.width / 2) * zoomRef.current - view.clientWidth / 2;
    view.scrollTop = 0;
  }, [layout]);

  const fit = () => {
    const view = viewport.current;
    if (!view) return;
    setZoom(
      fitZoom(
        { width: layout.width + 2 * PADDING, height: layout.height + 2 * PADDING + HEADER_ROOM },
        { width: view.clientWidth, height: view.clientHeight },
      ),
    );
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    const view = viewport.current;
    if (locked || !view || event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag.current = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
    view.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const view = viewport.current;
    if (!drag.current || !view) return;
    view.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    view.scrollTop = drag.current.top - (event.clientY - drag.current.y);
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div className={cn('relative flex overflow-hidden rounded-[6px] border bg-card', className)}>
      <div className="relative min-w-0 flex-1">
        <div className="pointer-events-none absolute left-4 top-3 z-10">
          <p className="border-l-2 border-primary pl-2 font-sans text-sm font-medium">{entry}</p>
          <p className="mt-1 pl-2.5 font-mono text-xs text-muted-foreground">{traceTimestamp(startTime)}</p>
        </div>

        {pageHref && (
          <Button asChild variant="ghost" size="icon" className="absolute right-3 top-3 z-10 h-8 w-8 border-border bg-muted">
            <Link to={pageHref} title="Open trace page" aria-label="Open trace page">
              <ExternalLink className="h-4 w-4" />
            </Link>
          </Button>
        )}

        <div
          ref={viewport}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            'h-full overflow-auto bg-[radial-gradient(hsl(var(--border))_1px,transparent_1px)] [background-size:16px_16px]',
            locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
          )}
        >
          <div
            className="relative mx-auto"
            style={{ width: layout.width * zoom + 2 * PADDING, height: layout.height * zoom + 2 * PADDING + HEADER_ROOM }}
          >
            <div
              className="absolute origin-top-left"
              style={{
                left: PADDING,
                top: PADDING + HEADER_ROOM,
                width: layout.width,
                height: layout.height,
                transform: `scale(${zoom})`,
              }}
            >
              <TraceTree
                layout={layout}
                selectedSpanId={selectedSpanId}
                onSpanClick={(span) => setSelectedSpanId(span.spanId === selectedSpanId ? undefined : span.spanId)}
              />
            </div>
          </div>
        </div>

        <div className="absolute bottom-3 left-3 z-10 flex flex-col rounded-[6px] border bg-muted p-0.5 shadow-lg">
          <CanvasControl label="Zoom in" onClick={() => setZoom(zoomIn)} disabled={locked || zoom >= MAX_ZOOM}>
            <ZoomIn className="h-4 w-4" />
          </CanvasControl>
          <CanvasControl label="Zoom out" onClick={() => setZoom(zoomOut)} disabled={locked || zoom <= MIN_ZOOM}>
            <ZoomOut className="h-4 w-4" />
          </CanvasControl>
          <CanvasControl label={locked ? 'Unlock canvas' : 'Lock canvas'} onClick={() => setLocked(!locked)}>
            {locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          </CanvasControl>
          <CanvasControl label="Fit to view" onClick={fit} disabled={locked}>
            <Scan className="h-4 w-4" />
          </CanvasControl>
        </div>
      </div>

      {selectedSpan && (
        <SpanDetail
          span={selectedSpan}
          spans={spans}
          onSelectSpan={setSelectedSpanId}
          onClose={() => setSelectedSpanId(undefined)}
          onCopySuccess={onCopySuccess}
        />
      )}
    </div>
  );
}
