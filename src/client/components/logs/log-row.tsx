import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Minus, Plus } from 'lucide-react';
import { attributeClause, fieldClause } from '../../../shared/log-query-text';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { flattenAttributes, levelOf } from './log-display';

export interface LogRowData {
  id: string;
  traceId: string | null;
  spanId: string | null;
  serviceName: string;
  timestamp: Date | string;
  severityNumber: number;
  severityText: string | null;
  body: string | null;
  attributes: Record<string, unknown>;
  resourceAttributes: Record<string, unknown>;
}

interface LogRowProps {
  log: LogRowData;
  expanded: boolean;
  onToggle: () => void;
  onAddClause: (clause: string) => void;
}

const utcTime = (timestamp: Date | string) => new Date(timestamp).toISOString().replace('T', ' ').replace('Z', '');

/** One log of the list: time (UTC), level, service and message; open, its fields, each one a filter. */
export function LogRow({ log, expanded, onToggle, onAddClause }: LogRowProps) {
  const level = levelOf(log.severityNumber);
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <li className="border-b border-border/50">
      <button
        type="button"
        className="flex w-full items-start gap-3 px-4 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <Chevron className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <time className="shrink-0 font-mono text-xs text-muted-foreground" dateTime={new Date(log.timestamp).toISOString()}>
          {utcTime(log.timestamp)}
        </time>
        <Badge tone={level.tone} className="w-14 shrink-0 justify-center uppercase">
          {level.name}
        </Badge>
        <span className="w-32 shrink-0 truncate font-mono text-xs text-primary" title={log.serviceName}>
          {log.serviceName}
        </span>
        <span className={`min-w-0 flex-1 font-mono text-sm ${expanded ? 'whitespace-pre-wrap break-all' : 'truncate'}`}>{log.body || '(empty)'}</span>
      </button>
      {expanded && <LogFields log={log} onAddClause={onAddClause} />}
    </li>
  );
}

function LogFields({ log, onAddClause }: { log: LogRowData; onAddClause: (clause: string) => void }) {
  const attributes = useMemo(() => flattenAttributes(log.attributes), [log.attributes]);
  const resource = useMemo(() => flattenAttributes(log.resourceAttributes), [log.resourceAttributes]);

  return (
    <div className="space-y-3 border-t border-border/50 bg-muted/30 px-4 py-3 pl-11">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="flex items-center gap-1 font-mono">
          <span className="text-muted-foreground">service</span>
          <span>{log.serviceName}</span>
          <FilterButtons label={`service ${log.serviceName}`} include={fieldClause('service', log.serviceName)} exclude={fieldClause('service', log.serviceName, true)} onAddClause={onAddClause} />
        </span>
        {log.traceId && (
          <>
            <Link to={`/traces/${log.traceId}`} className="font-mono text-primary hover:underline">
              View trace {log.traceId.slice(0, 8)}
            </Link>
            <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => onAddClause(fieldClause('trace_id', log.traceId ?? ''))}>
              Logs of this trace
            </Button>
          </>
        )}
      </div>
      <AttributeTable title="Attributes" entries={attributes} onAddClause={onAddClause} />
      <AttributeTable title="Resource" entries={resource} onAddClause={onAddClause} />
    </div>
  );
}

function AttributeTable({ title, entries, onAddClause }: { title: string; entries: ReturnType<typeof flattenAttributes>; onAddClause: (clause: string) => void }) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{title}</h4>
      <dl className="divide-y divide-border/40 border border-border/50 bg-background">
        {entries.map((entry) => {
          const include = attributeClause(entry.key, entry.text);
          const exclude = attributeClause(entry.key, entry.text, true);
          return (
            <div key={entry.key} className="group flex items-start gap-3 px-3 py-1 font-mono text-xs">
              <dt className="w-56 shrink-0 truncate text-blue-500" title={entry.key}>
                {entry.key}
              </dt>
              <dd className="min-w-0 flex-1 whitespace-pre-wrap break-all">{entry.text}</dd>
              {include && exclude && <FilterButtons label={`${entry.key} ${entry.text}`} include={include} exclude={exclude} onAddClause={onAddClause} />}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function FilterButtons({ label, include, exclude, onAddClause }: { label: string; include: string; exclude: string; onAddClause: (clause: string) => void }) {
  return (
    <span className="flex shrink-0">
      <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label={`Only ${label}`} title={include} onClick={() => onAddClause(include)}>
        <Plus className="h-3 w-3" />
      </Button>
      <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label={`Exclude ${label}`} title={exclude} onClick={() => onAddClause(exclude)}>
        <Minus className="h-3 w-3" />
      </Button>
    </span>
  );
}
