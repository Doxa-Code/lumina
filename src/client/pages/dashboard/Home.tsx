import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HeartPulse,
  KeyRound,
  Radar,
  Server,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { PageHeader } from '../../components/ui/page-header';
import { StatTile } from '../../components/ui/stat-tile';
import { EmptyState } from '../../components/ui/empty-state';
import { LinkList, LinkListItem, LinkListSkeleton } from '../../components/ui/link-list';
import { useProjectStore } from '../../stores/projectStore';
import { trpc } from '../../lib/trpc';
import { cn, formatDuration, timeAgo } from '../../lib/utils';
import { API_KEYS_PATH, INSTRUMENTATION_DOCS_PATH } from '../../lib/app-paths';
import { errorRateOf, healthOf, needsAttention } from '../../lib/service-health';
import { HEALTH_TONE_FILL, HEALTH_TONE_TEXT } from '../../components/ui/health-tone';
import { serializeTracesFilters } from '../../hooks/useTracesFilters';

const tracesUrl = (filters: NonNullable<Parameters<typeof serializeTracesFilters>[1]>) => `/traces${serializeTracesFilters(filters)}`;

function Panel({
  icon: Icon,
  title,
  description,
  viewAll,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  viewAll?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-primary" aria-hidden />
            {title}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {viewAll && (
          <Link
            to={viewAll.to}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
            aria-label={viewAll.label}
          >
            View all <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </CardHeader>
      <CardContent className="flex-1 p-0">{children}</CardContent>
    </Card>
  );
}

function GettingStarted() {
  const steps = [
    { icon: KeyRound, title: 'Create an API key', text: 'It authenticates the telemetry your services send.', to: API_KEYS_PATH, external: false },
    { icon: Radar, title: 'Instrument your app', text: 'Add OpenTelemetry with one of the examples.', to: INSTRUMENTATION_DOCS_PATH, external: true },
    { icon: Activity, title: 'Watch it arrive', text: 'Requests, errors and latency show up here on their own.', to: null, external: false },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Get started</CardTitle>
        <CardDescription>Send telemetry from your services to see their health here</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => {
            const body = (
              <>
                <div className="flex items-center justify-between">
                  <step.icon className="h-5 w-5 text-primary" aria-hidden />
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">0{index + 1}</span>
                </div>
                <div className="mt-4 font-semibold">{step.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </>
            );
            const box = 'block h-full border-2 border-border p-4';

            return (
              <li key={step.title}>
                {step.to ? (
                  <Link
                    to={step.to}
                    {...(step.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className={cn(box, 'transition-colors hover:border-primary')}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={cn(box, 'bg-muted/40')}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

export function HomePage() {
  const { currentProject } = useProjectStore();
  const enabled = !!currentProject;

  const services = trpc.traces.services.useQuery({}, { enabled });
  const slowest = trpc.traces.slowestEndpoints.useQuery({ limit: 5 }, { enabled });
  const errorProne = trpc.traces.errorEndpoints.useQuery({ limit: 5 }, { enabled });
  const recentErrors = trpc.traces.recentErrors.useQuery({ limit: 5 }, { enabled });

  if (!currentProject) {
    return (
      <EmptyState
        icon={Server}
        title="No project selected"
        description="Pick a project in the header to see its health."
        className="h-full"
      />
    );
  }

  const serviceList = services.data ?? [];
  const totalRequests = serviceList.reduce((sum, s) => sum + s.traceCount, 0);
  const totalErrors = serviceList.reduce((sum, s) => sum + s.errorCount, 0);
  const totalSpans = serviceList.reduce((sum, s) => sum + s.spanCount, 0);
  const overallErrorRate = errorRateOf({ errorCount: totalErrors, spanCount: totalSpans });
  const health = healthOf(overallErrorRate);
  const avgLatency = serviceList.length > 0
    ? serviceList.reduce((sum, s) => sum + s.avgDurationMs, 0) / serviceList.length
    : 0;
  const attention = needsAttention(serviceList);

  const kpisLoading = services.isLoading;
  const hasData = serviceList.length > 0;
  const slowestMax = Math.max(0, ...(slowest.data ?? []).map((e) => e.avgDurationMs));
  const errorMax = Math.max(0, ...(errorProne.data ?? []).map((e) => e.errorCount));
  const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title={currentProject.name} description="Health and performance of every service in the last 24 hours" />

      <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="System health"
          icon={HeartPulse}
          loading={kpisLoading}
          tone={hasData ? health.tone : undefined}
          value={hasData ? health.label : 'No data'}
          hint={hasData ? plural(serviceList.length, 'service') + ' reporting' : 'Waiting for telemetry'}
        />
        <StatTile
          label="Requests"
          icon={Activity}
          loading={kpisLoading}
          value={totalRequests.toLocaleString()}
          hint={plural(totalSpans, 'span')}
        />
        <StatTile
          label="Error rate"
          icon={AlertTriangle}
          loading={kpisLoading}
          tone={hasData ? health.tone : undefined}
          value={`${overallErrorRate.toFixed(2)}%`}
          hint={`${plural(totalErrors, 'error')} in ${plural(totalSpans, 'span')}`}
        />
        <StatTile
          label="Avg latency"
          icon={Clock}
          loading={kpisLoading}
          value={formatDuration(avgLatency)}
          hint="Mean across services"
        />
      </section>

      {!hasData && !kpisLoading ? (
        <GettingStarted />
      ) : (
        <>
          {attention.length > 0 && (
            <section
              aria-labelledby="attention-title"
              className="flex flex-col gap-3 border-2 border-warning/60 bg-warning/5 px-5 py-4 md:flex-row md:items-center"
            >
              <h2 id="attention-title" className="flex shrink-0 items-center gap-2 text-sm text-warning">
                <AlertTriangle className="h-4 w-4" aria-hidden />
                Needs attention
              </h2>
              <ul className="flex flex-wrap gap-2">
                {attention.slice(0, 5).map((service) => {
                  const tone = healthOf(errorRateOf(service)).tone;
                  return (
                    <li key={service.serviceName}>
                      <Link
                        to={tracesUrl({ serviceName: service.serviceName, status: 'ERROR' })}
                        className="inline-flex items-center gap-2 border-2 border-border bg-background px-3 py-1 text-sm transition-colors hover:border-warning"
                      >
                        <span className={cn('h-2 w-2 rounded-full', HEALTH_TONE_FILL[tone])} aria-hidden />
                        <span className="font-medium">{service.serviceName}</span>
                        <span className={cn('tabular-nums', HEALTH_TONE_TEXT[tone])}>{errorRateOf(service).toFixed(1)}% errors</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel icon={Clock} title="Slowest endpoints" description="Highest average latency in the last 24 hours">
              {slowest.isLoading ? (
                <LinkListSkeleton />
              ) : !slowest.data?.length ? (
                <EmptyState icon={Clock} title="No requests yet" />
              ) : (
                <LinkList label="Slowest endpoints">
                  {slowest.data.map((endpoint) => (
                    <LinkListItem
                      key={`${endpoint.serviceName}-${endpoint.name}`}
                      to={tracesUrl({ search: endpoint.name, serviceName: endpoint.serviceName })}
                      title={endpoint.name}
                      subtitle={endpoint.serviceName}
                      value={formatDuration(endpoint.avgDurationMs)}
                      detail={`p95 ${formatDuration(endpoint.p95DurationMs)}`}
                      share={slowestMax > 0 ? endpoint.avgDurationMs / slowestMax : 0}
                    />
                  ))}
                </LinkList>
              )}
            </Panel>

            <Panel icon={AlertTriangle} title="Error-prone endpoints" description="Most errors in the last 24 hours">
              {errorProne.isLoading ? (
                <LinkListSkeleton />
              ) : !errorProne.data?.length ? (
                <EmptyState icon={CheckCircle2} tone="success" title="No errors detected" description="No endpoint returned an error." />
              ) : (
                <LinkList label="Error-prone endpoints">
                  {errorProne.data.map((endpoint) => (
                    <LinkListItem
                      key={`${endpoint.serviceName}-${endpoint.name}`}
                      to={tracesUrl({ search: endpoint.name, serviceName: endpoint.serviceName, status: 'ERROR' })}
                      title={endpoint.name}
                      subtitle={endpoint.serviceName}
                      value={<span className="text-destructive">{plural(endpoint.errorCount, 'error')}</span>}
                      detail={`${endpoint.errorRate.toFixed(1)}% of requests`}
                      share={errorMax > 0 ? endpoint.errorCount / errorMax : 0}
                      shareClassName="bg-destructive/70"
                    />
                  ))}
                </LinkList>
              )}
            </Panel>

            <Panel icon={Zap} title="Recent errors" description="Latest error occurrences" viewAll={{ to: '/errors', label: 'View all errors' }}>
              {recentErrors.isLoading ? (
                <LinkListSkeleton />
              ) : !recentErrors.data?.length ? (
                <EmptyState icon={CheckCircle2} tone="success" title="No recent errors" />
              ) : (
                <LinkList label="Recent errors">
                  {recentErrors.data.map((error) => (
                    <LinkListItem
                      key={`${error.traceId}-${error.spanId}`}
                      to={`/traces/${error.traceId}`}
                      leading={<span className="h-2 w-2 shrink-0 rounded-full bg-destructive" aria-hidden />}
                      title={error.name}
                      subtitle={error.statusMessage || error.serviceName}
                      detail={timeAgo(error.startTime)}
                    />
                  ))}
                </LinkList>
              )}
            </Panel>

            <Panel icon={Server} title="Services" description="Services that sent telemetry in the last 24 hours" viewAll={{ to: '/services', label: 'View all services' }}>
              {services.isLoading ? (
                <LinkListSkeleton />
              ) : (
                <LinkList label="Services">
                  {serviceList.slice(0, 5).map((service) => {
                    const rate = errorRateOf(service);
                    const tone = healthOf(rate).tone;
                    return (
                      <LinkListItem
                        key={service.serviceName}
                        to={tracesUrl({ serviceName: service.serviceName })}
                        leading={
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', HEALTH_TONE_FILL[tone])} role="img" aria-label={healthOf(rate).label} />
                        }
                        title={service.serviceName}
                        subtitle={plural(service.traceCount, 'request')}
                        value={formatDuration(service.avgDurationMs)}
                        detail={<span className={rate > 1 ? HEALTH_TONE_TEXT[tone] : undefined}>{rate.toFixed(1)}% errors</span>}
                      />
                    );
                  })}
                </LinkList>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
