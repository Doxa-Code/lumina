import { Link } from 'react-router-dom';
import { ArrowRight, Server } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { PageHeader } from '../../components/ui/page-header';
import { EmptyState } from '../../components/ui/empty-state';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { cn, formatDuration, timeAgo } from '../../lib/utils';
import { API_KEYS_PATH } from '../../lib/app-paths';
import { errorRateOf, healthOf } from '../../lib/service-health';
import { HEALTH_TONE_FILL, HEALTH_TONE_TEXT } from '../../components/ui/health-tone';
import { serializeTracesFilters } from '../../hooks/useTracesFilters';

interface ServiceStats {
  serviceName: string;
  spanCount: number;
  errorCount: number;
  avgDurationMs: number;
  p99DurationMs: number;
  traceCount: number;
  lastSeen: string;
}

const serviceUrlOf = (serviceName: string) => '/traces' + serializeTracesFilters({ serviceName });

function Figure({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={cn('text-lg font-semibold tabular-nums', className)}>{value}</dd>
    </div>
  );
}

function ServiceCard({ service }: { service: ServiceStats }) {
  const errorRate = errorRateOf(service);
  const health = healthOf(errorRate);

  return (
    <Link
      to={serviceUrlOf(service.serviceName)}
      className="group flex flex-col border-2 border-border bg-card transition-colors hover:border-primary"
    >
      <div className="flex items-start justify-between gap-3 border-b-2 border-border px-5 py-4">
        <div className="min-w-0">
          <div className="truncate font-semibold">{service.serviceName}</div>
          <div className="mt-1 flex items-center gap-2 text-xs">
            <span className={cn('h-2 w-2 rounded-full', HEALTH_TONE_FILL[health.tone])} aria-hidden />
            <span className={HEALTH_TONE_TEXT[health.tone]}>{health.label}</span>
            <span className="text-muted-foreground">· seen {timeAgo(service.lastSeen)}</span>
          </div>
        </div>
        <ArrowRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none"
          aria-hidden
        />
      </div>
      <dl className="grid grid-cols-2 gap-4 px-5 py-4">
        <Figure label="Requests" value={service.traceCount.toLocaleString()} />
        <Figure label="Error rate" value={`${errorRate.toFixed(2)}%`} className={errorRate > 1 ? HEALTH_TONE_TEXT[health.tone] : undefined} />
        <Figure label="Avg" value={formatDuration(service.avgDurationMs)} />
        <Figure label="P99" value={formatDuration(service.p99DurationMs)} />
      </dl>
    </Link>
  );
}

function ServiceCardSkeleton() {
  return (
    <div className="border-2 border-border bg-card" aria-hidden>
      <div className="space-y-2 border-b-2 border-border px-5 py-4">
        <div className="h-4 w-32 animate-pulse bg-muted motion-reduce:animate-none" />
        <div className="h-3 w-24 animate-pulse bg-muted motion-reduce:animate-none" />
      </div>
      <div className="grid grid-cols-2 gap-4 px-5 py-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-16 animate-pulse bg-muted motion-reduce:animate-none" />
            <div className="h-6 w-12 animate-pulse bg-muted motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ServicesPage() {
  const { currentProject } = useProjectStore();

  const { data: services, isLoading } = trpc.traces.services.useQuery(
    {},
    { enabled: !!currentProject }
  );

  if (!currentProject) {
    return <EmptyState icon={Server} title="No project selected" description="Select a project to view services." className="h-full" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Services" description="Services that sent telemetry in the last 24 hours" />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
          {[1, 2, 3].map((i) => <ServiceCardSkeleton key={i} />)}
        </div>
      ) : !services || services.length === 0 ? (
        <Card>
          <EmptyState
            icon={Server}
            title="No services detected"
            description="Start sending traces to see your services here."
            action={
              <Button asChild>
                <Link to={API_KEYS_PATH}>Get API key</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {services.map((service) => (
              <ServiceCard key={service.serviceName} service={service} />
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Service health summary</CardTitle>
              <CardDescription>Every service side by side</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead className="text-right">Traces</TableHead>
                    <TableHead className="text-right">Spans</TableHead>
                    <TableHead className="text-right">Errors</TableHead>
                    <TableHead className="text-right">Error rate</TableHead>
                    <TableHead className="text-right">Avg duration</TableHead>
                    <TableHead className="text-right">P99</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((service) => {
                    const errorRate = errorRateOf(service);
                    const health = healthOf(errorRate);
                    return (
                      <TableRow key={service.serviceName}>
                        <TableCell>
                          <Link to={serviceUrlOf(service.serviceName)} className="inline-flex items-center gap-2 font-medium text-primary hover:underline">
                            <span className={cn('h-2 w-2 rounded-full', HEALTH_TONE_FILL[health.tone])} role="img" aria-label={health.label} />
                            {service.serviceName}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{service.traceCount.toLocaleString()}</TableCell>
                        <TableCell className="text-right tabular-nums">{service.spanCount.toLocaleString()}</TableCell>
                        <TableCell className={cn('text-right tabular-nums', service.errorCount > 0 && 'text-destructive')}>
                          {service.errorCount.toLocaleString()}
                        </TableCell>
                        <TableCell className={cn('text-right tabular-nums', HEALTH_TONE_TEXT[health.tone])}>{errorRate.toFixed(2)}%</TableCell>
                        <TableCell className="text-right tabular-nums">{formatDuration(service.avgDurationMs)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatDuration(service.p99DurationMs)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
