import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { parseAsInteger, useQueryState } from 'nuqs';
import { Activity, AlertTriangle, ArrowLeft, FileText } from 'lucide-react';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { formatDuration } from '../../lib/utils';
import { tracePath } from '../../lib/app-paths';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Notice } from '../../components/ui/notice';
import { CopyLinkButton } from '../../components/support/copy-link-button';
import { AssistantPanel } from '../../components/assistant/assistant-panel';
import { DEFAULT_TIMELINE_PERIOD_DAYS, TIMELINE_PERIOD_OPTIONS, timelinePeriodOf } from './timeline-period';

type Timeline = RouterOutputs['support']['timeline'];
type TimelineEntry = Timeline['entries'][number];

interface TimelineViewProps {
  kind: 'end-user' | 'browser-session';
  identifier: string;
  title: string;
  backTo: { href: string; label: string };
  /** Panels shown between the summary and the entries (the assistant, the session recording). */
  children?: ReactNode;
}

const ERROR_SEVERITY = 17;
const formatMoment = (moment: Date) => moment.toLocaleString();

/** What one end user or browser session went through: summary first, then every request and log. */
export function TimelineView({ kind, identifier, title, backTo, children }: TimelineViewProps) {
  const { currentProject } = useProjectStore();
  const [days, setDays] = useQueryState('days', parseAsInteger.withDefault(DEFAULT_TIMELINE_PERIOD_DAYS));
  // The period is taken once per choice, so the query does not change on every render.
  const period = useMemo(() => timelinePeriodOf(days, new Date()), [days]);

  const timeline = trpc.support.timeline.useQuery(
    { kind, identifier, from: period.from, to: period.to },
    { enabled: !!currentProject },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link to={backTo.href} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> {backTo.label}
          </Link>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="font-mono text-sm text-muted-foreground break-all">{identifier}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {TIMELINE_PERIOD_OPTIONS.map((option) => (
            <Button key={option.days} size="sm" variant={days === option.days ? 'default' : 'outline'} onClick={() => setDays(option.days)}>
              {option.label}
            </Button>
          ))}
          <CopyLinkButton />
        </div>
      </div>

      {timeline.error && <Notice tone="error">{errorMessageOf(timeline.error)}</Notice>}

      {timeline.data && <TimelineSummaryCards summary={timeline.data.summary} />}

      <TimelineAssistant kind={kind} identifier={identifier} period={period} />

      {children}

      <Card>
        {timeline.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">Loading the timeline…</CardContent>
        ) : !timeline.data || timeline.data.entries.length === 0 ? (
          <CardContent className="py-12 text-center">
            <h3 className="font-medium">Nothing in this period</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              No request or log carried this {kind === 'end-user' ? 'end user' : 'session'}. Try a longer period, or check that the
              application sends {kind === 'end-user' ? 'enduser.id or user.email' : 'session.id'} as an attribute.
            </p>
          </CardContent>
        ) : (
          <ol className="divide-y">
            {timeline.data.entries.map((entry) => (
              <TimelineEntryRow key={entry.kind === 'request' ? `r-${entry.traceId}` : `l-${entry.id}`} entry={entry} />
            ))}
          </ol>
        )}
        {timeline.data?.truncated && (
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            Showing the 200 most recent requests and logs of the period. Pick a shorter period to see the rest.
          </p>
        )}
      </Card>
    </div>
  );
}

function TimelineSummaryCards({ summary }: { summary: Timeline['summary'] }) {
  const cards = [
    { label: 'Last seen', value: summary.lastSeenAt ? formatMoment(summary.lastSeenAt) : '—' },
    { label: 'First seen', value: summary.firstSeenAt ? formatMoment(summary.firstSeenAt) : '—' },
    { label: 'Requests', value: String(summary.requestCount) },
    { label: 'Failed requests', value: String(summary.failedRequestCount), danger: summary.failedRequestCount > 0 },
    { label: 'Error logs', value: String(summary.errorLogCount), danger: summary.errorLogCount > 0 },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardContent className="pt-6">
              <div className={`text-lg font-bold ${card.danger ? 'text-red-500' : ''}`}>{card.value}</div>
              <div className="text-sm text-muted-foreground">{card.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      {summary.services.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Services:
          {summary.services.map((service) => (
            <Badge key={service}>{service}</Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function TimelineEntryRow({ entry }: { entry: TimelineEntry }) {
  if (entry.kind === 'request') {
    return (
      <li className="flex items-start gap-3 px-4 py-3">
        <Activity className={`mt-0.5 h-4 w-4 shrink-0 ${entry.failed ? 'text-red-500' : 'text-muted-foreground'}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={tracePath(entry.traceId)} className="font-medium hover:underline">
              {entry.name}
            </Link>
            <Badge>{entry.serviceName}</Badge>
            <span className="text-xs text-muted-foreground">{formatDuration(entry.durationMs)}</span>
            {entry.failed && <Badge tone="danger">Failed</Badge>}
          </div>
          {entry.statusMessage && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{entry.statusMessage}</p>}
        </div>
        <time className="shrink-0 text-xs text-muted-foreground">{formatMoment(entry.startedAt)}</time>
      </li>
    );
  }
  const isError = entry.severityNumber >= ERROR_SEVERITY;
  const Icon = isError ? AlertTriangle : FileText;
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${isError ? 'text-red-500' : 'text-muted-foreground'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isError ? 'danger' : 'neutral'}>{entry.severityText ?? `severity ${entry.severityNumber}`}</Badge>
          <Badge>{entry.serviceName}</Badge>
          {entry.traceId && (
            <Link to={tracePath(entry.traceId)} className="text-xs text-primary hover:underline">
              Open trace
            </Link>
          )}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words font-mono text-sm">{entry.body ?? ''}</p>
      </div>
      <time className="shrink-0 text-xs text-muted-foreground">{formatMoment(entry.timestamp)}</time>
    </li>
  );
}

/** Sums up the period on screen for the agent answering the ticket. */
function TimelineAssistant({ kind, identifier, period }: { kind: TimelineViewProps['kind']; identifier: string; period: { from: Date; to: Date } }) {
  const summarize = trpc.assistant.summarizeTimeline.useMutation();
  return (
    <AssistantPanel
      description={`A summary of what this ${kind === 'end-user' ? 'end user' : 'session'} went through in the period, for answering their ticket.`}
      actionLabel="Summarize"
      onAsk={() => summarize.mutate({ kind, identifier, from: period.from, to: period.to })}
      pending={summarize.isPending}
      answer={summarize.data?.text}
      error={summarize.error}
    />
  );
}
