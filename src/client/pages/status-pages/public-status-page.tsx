import { useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { cn } from '../../lib/utils';
import { UptimeBars } from '../../components/uptime/uptime-bars';
import { formatUptime } from '../../components/uptime/uptime-view';
import { INCIDENT_STATUS_LABEL, OVERALL_TEXT } from './status-view';

const OVERALL_STYLE = {
  operational: { Icon: CheckCircle2, className: 'border-success text-success' },
  degraded: { Icon: AlertTriangle, className: 'border-warning text-warning' },
  outage: { Icon: XCircle, className: 'border-destructive text-destructive' },
} as const;

/** The status page of a project, open to anyone at /status/<slug>. */
export function PublicStatusPage() {
  const { slug = '' } = useParams();
  const status = trpc.statusPages.public.useQuery({ slug }, { refetchInterval: 60_000, retry: false });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-12">
        {status.isLoading && <p className="text-center text-muted-foreground">Loading…</p>}
        {status.error && <p className="text-center text-muted-foreground">{errorMessageOf(status.error)}</p>}
        {status.data && (
          <>
            <header className="space-y-2">
              <h1 className="text-3xl font-bold">{status.data.title}</h1>
              {status.data.description && <p className="text-muted-foreground">{status.data.description}</p>}
            </header>

            {(() => {
              const { Icon, className } = OVERALL_STYLE[status.data.overall];
              return (
                <div role="status" className={cn('flex items-center gap-3 border-2 px-5 py-4 text-lg font-semibold', className)}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                  {OVERALL_TEXT[status.data.overall]}
                </div>
              );
            })()}

            {status.data.components.length > 0 && (
              <section className="space-y-6" aria-label="Systems">
                {status.data.components.map((component) => (
                  <div key={component.name} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{component.name}</span>
                      <span className={cn('text-sm', component.state === 'down' ? 'text-destructive' : 'text-muted-foreground')}>
                        {component.state === 'down' ? 'Down' : `${formatUptime(component.uptime)} uptime`}
                      </span>
                    </div>
                    <UptimeBars days={component.dailyUptime} />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>90 days ago</span>
                      <span>Today</span>
                    </div>
                  </div>
                ))}
              </section>
            )}

            <section className="space-y-4" aria-label="Incidents">
              <h2 className="text-xl font-semibold">Incidents</h2>
              {status.data.incidents.length === 0 && <p className="text-muted-foreground">No incidents in the last 14 days.</p>}
              {status.data.incidents.map((incident) => (
                <article key={incident.id} className="space-y-3 border-2 p-4">
                  <h3 className="font-semibold">
                    {incident.title}
                    <span className={cn('ml-2 text-sm font-normal', incident.status === 'resolved' ? 'text-success' : 'text-warning')}>
                      {INCIDENT_STATUS_LABEL[incident.status]}
                    </span>
                  </h3>
                  <ol className="space-y-2">
                    {[...incident.updates].reverse().map((update) => (
                      <li key={update.id} className="text-sm">
                        <span className="font-medium">{INCIDENT_STATUS_LABEL[update.status]}</span> — {update.message}
                        <div className="text-xs text-muted-foreground">{new Date(update.postedAt).toLocaleString()}</div>
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </section>
          </>
        )}
        <footer className="pt-8 text-center text-xs text-muted-foreground">Powered by Tracklime</footer>
      </main>
    </div>
  );
}
