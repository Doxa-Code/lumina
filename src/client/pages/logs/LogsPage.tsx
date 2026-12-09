import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData } from '@tanstack/react-query';
import { Bell, Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { appendClause, queryFromLink } from '../../../shared/log-query-text';
import { EMPTY_ALERT_DRAFT, draftUrlOf } from '../../components/alerts/alert-draft';
import { LogFieldsPanel } from '../../components/logs/log-fields-panel';
import { LogHistogram } from '../../components/logs/log-histogram';
import { LogRow } from '../../components/logs/log-row';
import { LogSearchBar } from '../../components/logs/log-search-bar';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { ChoiceSelect } from '../../components/ui/choice-select';
import { CodeBlock } from '../../components/ui/code-block';
import { Notice } from '../../components/ui/notice';
import { PAGE_SIZE, useLogsFilters } from '../../hooks/useLogsFilters';
import { errorMessageOf } from '../../lib/error-messages';
import { LOG_TIME_RANGES, type LogTimeRange, periodOf, zoomedPeriod } from '../../lib/log-time-range';
import { trpc } from '../../lib/trpc';
import { formatNumber } from '../../lib/utils';
import { useProjectStore } from '../../stores/projectStore';

/** Live mode searches again this often, moving the period up to now. */
const LIVE_INTERVAL_MS = 3000;
const CUSTOM_RANGE = 'custom';

export function LogsPage() {
  const { currentProject } = useProjectStore();
  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to view logs</p>
      </div>
    );
  }
  return <LogsExplorer />;
}

function LogsExplorer() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const [filters, setFilters] = useLogsFilters();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [now, setNow] = useState(() => new Date());
  const [alertError, setAlertError] = useState<string | null>(null);

  // Links from other screens (?serviceName=&severity=&attr=) become clauses of the search bar.
  const hasLinkFilters = filters.serviceName !== null || filters.severity !== null || filters.attr.length > 0;
  const query = hasLinkFilters ? queryFromLink(filters) : filters.search;
  useEffect(() => {
    if (hasLinkFilters) void setFilters({ search: query, serviceName: null, severity: null, attr: [] }, { history: 'replace' });
  }, [hasLinkFilters, query, setFilters]);

  useEffect(() => {
    if (!filters.live) return;
    const timer = window.setInterval(() => setNow(new Date()), LIVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [filters.live]);

  const absolute = filters.from !== null;
  const period = useMemo(() => periodOf({ range: filters.range, from: filters.from, to: filters.to }, now), [filters.range, filters.from, filters.to, now]);
  const search = useMemo(() => ({ query, from: new Date(period.from), to: new Date(period.to) }), [query, period]);

  const logs = trpc.logs.search.useInfiniteQuery(
    { ...search, limit: PAGE_SIZE },
    { getNextPageParam: (page) => page.nextCursor, placeholderData: keepPreviousData, retry: false },
  );
  const histogram = trpc.logs.histogram.useQuery(search, { placeholderData: keepPreviousData, retry: false });

  const rows = logs.data?.pages.flatMap((page) => page.logs) ?? [];
  const total = histogram.data?.buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  const searchError = logs.error ? errorMessageOf(logs.error) : null;

  const runSearch = (next: string) => {
    setExpanded(new Set());
    setNow(new Date());
    void setFilters({ search: next });
  };
  const addClause = (clause: string) => runSearch(appendClause(query, clause));

  const pickRange = (range: string) => {
    if (range === CUSTOM_RANGE) return;
    setNow(new Date());
    void setFilters({ range: range as LogTimeRange, from: null, to: null });
  };

  const createAlert = async () => {
    setAlertError(null);
    try {
      const draft = await utils.logs.alertFilters.fetch({ query });
      const untranslated = draft.untranslated.length > 0 ? ` Left out (an alert cannot express them): ${draft.untranslated.join(' ')}` : '';
      navigate(
        draftUrlOf({
          ...EMPTY_ALERT_DRAFT,
          name: query ? `Logs: ${query.slice(0, 80)}` : 'Logs',
          description: `Counts the logs of the search "${query}".${untranslated}`,
          query: { dataset: 'logs', filters: draft.filters.slice(0, 20), calculation: { operator: 'count', field: null }, groupBy: ['serviceName'] },
          windowMinutes: 15,
          frequencyMinutes: 5,
        }),
      );
    } catch (failure) {
      setAlertError(errorMessageOf(failure as Parameters<typeof errorMessageOf>[0]));
    }
  };

  const rangeChoices = absolute
    ? [{ value: CUSTOM_RANGE, label: `${period.from.slice(0, 16).replace('T', ' ')} to ${period.to.slice(0, 16).replace('T', ' ')} UTC` }, ...LOG_TIME_RANGES]
    : LOG_TIME_RANGES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Logs</h1>
          <p className="text-muted-foreground">Search every log and field of the project</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChoiceSelect aria-label="Period" value={absolute ? CUSTOM_RANGE : filters.range} choices={rangeChoices} onValueChange={pickRange} className="w-56" />
          {absolute && (
            <Button variant="outline" onClick={() => pickRange(filters.range)} aria-label="Back to the relative period">
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
          <Button variant="outline" onClick={() => void setFilters({ live: !filters.live, from: null, to: null })} aria-pressed={filters.live}>
            {filters.live ? (
              <>
                <Pause className="mr-2 h-4 w-4" />
                Live
              </>
            ) : (
              <>
                <Play className="mr-2 h-4 w-4" />
                Live tail
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => void createAlert()}>
            <Bell className="mr-2 h-4 w-4" />
            Create alert
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/settings/retention" aria-label="Retention and drop rules">
              <Settings2 className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      <LogSearchBar query={query} onSearch={runSearch} error={searchError} />
      {alertError && <Notice tone="error">{alertError}</Notice>}

      <Card>
        <div className="flex items-center justify-between border-b-2 border-border px-4 py-2 text-xs text-muted-foreground">
          <span>
            {histogram.error ? 'No count for this search' : total === undefined ? 'Counting...' : `${formatNumber(total)} logs`}
            {histogram.data && ` from ${period.from.slice(0, 19).replace('T', ' ')} to ${period.to.slice(0, 19).replace('T', ' ')} UTC`}
          </span>
          {filters.live && <span className="font-medium text-green-600">Live: searching every {LIVE_INTERVAL_MS / 1000}s</span>}
        </div>
        {histogram.data && (
          <div className="border-b-2 border-border px-4 py-3">
            <LogHistogram
              buckets={histogram.data.buckets}
              bucketSeconds={histogram.data.bucketSeconds}
              onSelectBucket={(start) => void setFilters({ ...zoomedPeriod(start, histogram.data.bucketSeconds), live: false })}
            />
          </div>
        )}

        <div className="grid lg:grid-cols-[18rem_1fr]">
          <aside className="border-b-2 border-border lg:border-b-0 lg:border-r-2">
            <LogFieldsPanel search={search} onAddClause={addClause} />
          </aside>
          <section aria-label="Logs" className="min-w-0">
            {logs.isLoading ? (
              <p className="p-8 text-center text-muted-foreground">Loading logs...</p>
            ) : searchError ? (
              <p className="p-8 text-center text-muted-foreground">Fix the search to see logs.</p>
            ) : rows.length === 0 ? (
              <NoLogs searched={query !== ''} />
            ) : (
              <>
                <ul>
                  {rows.map((log) => (
                    <LogRow
                      key={log.id}
                      log={log}
                      expanded={expanded.has(log.id)}
                      onToggle={() =>
                        setExpanded((current) => {
                          const next = new Set(current);
                          if (!next.delete(log.id)) next.add(log.id);
                          return next;
                        })
                      }
                      onAddClause={addClause}
                    />
                  ))}
                </ul>
                {logs.hasNextPage && (
                  <div className="p-4 text-center">
                    <Button variant="outline" onClick={() => void logs.fetchNextPage()} disabled={logs.isFetchingNextPage}>
                      {logs.isFetchingNextPage ? 'Loading...' : 'Load older logs'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </Card>
    </div>
  );
}

function NoLogs({ searched }: { searched: boolean }) {
  if (searched) {
    return <p className="p-8 text-center text-muted-foreground">No log matches the search in this period. Widen the period or remove a clause.</p>;
  }
  const endpoint = window.location.origin;
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-8">
      <div className="text-center">
        <h3 className="mb-2 text-lg font-semibold">No logs in this period</h3>
        <p className="text-muted-foreground">
          Send logs with OpenTelemetry (OTLP over HTTP). A message that is a JSON object becomes searchable fields, like
          <code className="mx-1 font-mono">order.id:7</code>.
        </p>
      </div>
      <CodeBlock
        language="bash"
        title="OpenTelemetry exporter"
        code={`OTEL_EXPORTER_OTLP_ENDPOINT=${endpoint}
OTEL_EXPORTER_OTLP_PROTOCOL=http/json
OTEL_EXPORTER_OTLP_HEADERS=x-api-key=<YOUR_API_KEY>`}
      />
      <p className="text-center text-sm text-muted-foreground">
        Need an API key?{' '}
        <Link to="/settings/api-keys" className="text-primary hover:underline">
          Create one in Settings
        </Link>
      </p>
    </div>
  );
}
