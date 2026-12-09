import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bell, BellOff, History, Trash2 } from 'lucide-react';
import { calculationTextOf, type AlertDefinition } from '../../../shared/alert-definition';
import { AlertChart } from '../../components/alerts/alert-chart';
import { AlertChecksStrip } from '../../components/alerts/alert-checks-strip';
import { AlertDefinitionPanel } from '../../components/alerts/alert-definition-panel';
import { draftFromSearch, draftParamOf, chartOf, invalidDraftMessageOf, type AlertDraft } from '../../components/alerts/alert-draft';
import { AlertGroupsTable } from '../../components/alerts/alert-groups-table';
import { AlertStatusBadge } from '../../components/alerts/AlertStatusBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Notice } from '../../components/ui/notice';
import { errorCodeOf, errorMessageOf } from '../../lib/error-messages';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { timeAgo } from '../../lib/utils';
import { useProjectStore } from '../../stores/projectStore';

type AlertView = RouterOutputs['alerts']['get'];

/** An alert, saved (`/alerts/:alertId`) or about to be created (`/alerts/new`, maybe with a draft in the address). */
export function AlertPage() {
  const { alertId } = useParams<{ alertId: string }>();
  const { currentProject } = useProjectStore();

  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to see its alerts</p>
      </div>
    );
  }
  return alertId ? <SavedAlert id={alertId} /> : <NewAlert />;
}

function NewAlert() {
  const [search] = useSearchParams();
  const draftParam = draftParamOf(search);
  // The draft only seeds the editor: from here on, the editor owns it.
  const initial = useMemo(() => draftFromSearch(draftParam), [draftParam]);
  return <AlertEditor key={draftParam ?? 'empty'} alert={null} initial={initial} />;
}

function SavedAlert({ id }: { id: string }) {
  const alert = trpc.alerts.get.useQuery({ id }, { retry: (count, error) => errorCodeOf(error) !== 'ALERT_NOT_FOUND' && count < 2 });

  if (alert.isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <div className="h-[600px] animate-pulse border-2 border-border bg-muted" />
        <div className="h-[600px] animate-pulse border-2 border-border bg-muted" />
      </div>
    );
  }
  if (!alert.data) {
    return (
      <div className="mx-auto max-w-md space-y-4 py-16">
        <Notice tone="error">{alert.error ? errorMessageOf(alert.error) : 'This alert no longer exists in the project.'}</Notice>
        <Button variant="outline" asChild>
          <Link to="/alerts">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to alerts
          </Link>
        </Button>
      </div>
    );
  }
  // Keyed by the alert only: a refetch after saving keeps what is being edited.
  return <AlertEditor key={alert.data.id} alert={alert.data} initial={alert.data.definition} />;
}

const sameDefinition = (a: AlertDefinition, b: AlertDefinition) => JSON.stringify(a) === JSON.stringify(b);

function AlertEditor({ alert, initial }: { alert: AlertView | null; initial: AlertDraft }) {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<AlertDraft>(initial);
  // What the chart shows: the definition last checked. A saved or complete draft is checked as soon as the page opens.
  const [checked, setChecked] = useState<AlertDefinition | null>(invalidDraftMessageOf(initial) === null ? initial : null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const channels = trpc.alerts.listChannels.useQuery({});
  const preview = trpc.alerts.check.useQuery({ definition: checked ?? initial }, { enabled: checked !== null, retry: false });

  const save = trpc.alerts.save.useMutation({
    onSuccess: ({ id }) => {
      void utils.alerts.get.invalidate({ id });
      void utils.alerts.list.invalidate();
      void utils.alerts.stats.invalidate();
      if (!alert) navigate(`/alerts/${id}`, { replace: true });
    },
  });
  const toggle = useToggleAlert(alert?.id ?? null);
  const remove = trpc.alerts.delete.useMutation({
    onSuccess: () => {
      void utils.alerts.list.invalidate();
      void utils.alerts.stats.invalidate();
      navigate('/alerts');
    },
  });

  const problem = invalidDraftMessageOf(draft);
  const runCheck = () => {
    if (checked && sameDefinition(checked, draft)) void preview.refetch();
    else setChecked(draft);
  };

  const shown = checked ?? draft;
  const title = calculationTextOf(shown.query.calculation);
  const chart = preview.data ? chartOf(preview.data.series, preview.data.groups.map((group) => group.group)) : null;
  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <Button variant="outline" size="icon" asChild aria-label="Back to alerts">
            <Link to="/alerts">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <Bell className="h-5 w-5 text-muted-foreground" aria-hidden />
              <h1 className="truncate text-2xl font-bold">{alert ? alert.definition.name : draft.name || 'New alert'}</h1>
              {alert && (
                <>
                  <Badge tone={alert.enabled ? 'success' : 'neutral'}>{alert.enabled ? 'Enabled' : 'Disabled'}</Badge>
                  <AlertStatusBadge state={alert.state} />
                </>
              )}
            </div>
            {(alert?.definition.description ?? draft.description) && (
              <p className="mt-1 text-muted-foreground">{alert?.definition.description ?? draft.description}</p>
            )}
            {alert?.lastTriggeredAt && <p className="mt-1 font-mono text-xs text-muted-foreground">Last triggered {timeAgo(alert.lastTriggeredAt.toISOString())}</p>}
          </div>
        </div>
        {alert && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setHistoryOpen((open) => !open)} aria-pressed={historyOpen}>
              <History className="mr-2 h-4 w-4" />
              History
            </Button>
            <Button variant="outline" onClick={() => toggle.mutate(!alert.enabled)} disabled={toggle.isPending}>
              {alert.enabled ? <BellOff className="mr-2 h-4 w-4" /> : <Bell className="mr-2 h-4 w-4" />}
              {alert.enabled ? 'Disable' : 'Enable'}
            </Button>
            <Button variant="outline" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {save.error && <Notice tone="error">{errorMessageOf(save.error)}</Notice>}
      {toggle.error && <Notice tone="error">{errorMessageOf(toggle.error)}</Notice>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(320px,420px)_1fr]">
        <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-8rem)]">
          <AlertDefinitionPanel
            draft={draft}
            onChange={setDraft}
            channels={channels.data ?? []}
            onCheck={runCheck}
            onSave={() => save.mutate({ id: alert?.id ?? null, definition: draft })}
            checking={preview.isFetching}
            saving={save.isPending}
            problem={problem}
          />
        </div>

        <div className="min-w-0 space-y-6">
          {alert && <AlertChecksStrip checks={alert.latestChecks} now={now} />}

          {historyOpen && alert && <AlertHistory history={alert.history} />}

          {checked === null ? (
            <div className="border-2 border-dashed border-border p-12 text-center text-sm text-muted-foreground">
              Fill in the definition and press <strong>Check alert</strong> to see what it would find over its window.
            </div>
          ) : preview.error ? (
            <Notice tone="error">{errorMessageOf(preview.error)}</Notice>
          ) : !preview.data || !chart ? (
            <div className="h-80 animate-pulse border-2 border-border bg-muted" />
          ) : (
            <>
              <Notice tone={preview.data.triggered ? 'error' : 'success'}>
                {preview.data.triggered
                  ? `Over the last ${shown.windowMinutes} min, ${preview.data.groups.filter((group) => group.breached).length} group(s) breach ${shown.threshold.operator} ${shown.threshold.value}: this check would trigger.`
                  : `Over the last ${shown.windowMinutes} min, no group breaches ${shown.threshold.operator} ${shown.threshold.value}: this check would pass.`}
              </Notice>
              <AlertChart title={title} rows={chart.rows} groups={chart.groups} threshold={shown.threshold} from={preview.data.from} to={preview.data.to} />
              <AlertGroupsTable title={title} groups={preview.data.groups} drawn={chart.groups} />
            </>
          )}
        </div>
      </div>

      {alert && (
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Delete alert"
          description={`Delete "${alert.definition.name}"? Its checks and history go with it. This cannot be undone.`}
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={() => remove.mutateAsync({ id: alert.id }).then(() => undefined)}
        />
      )}
    </div>
  );
}

function AlertHistory({ history }: { history: AlertView['history'] }) {
  return (
    <div className="border-2 border-border bg-card p-4">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide">History</h2>
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">The alert has not fired yet.</p>
      ) : (
        <ol className="space-y-2">
          {history.map((transition) => (
            <li key={`${transition.event}-${transition.at.toISOString()}`} className="flex items-center justify-between gap-4 font-mono text-sm">
              <Badge tone={transition.event === 'triggered' ? 'danger' : 'success'}>{transition.event}</Badge>
              <span className="text-muted-foreground">{transition.value ?? '—'}</span>
              <span className="text-muted-foreground">{transition.at.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Enables or disables the alert at once on the page, sending it in the background and undoing it if it fails. */
function useToggleAlert(id: string | null) {
  const utils = trpc.useUtils();
  const enable = trpc.alerts.enable.useMutation();
  const disable = trpc.alerts.disable.useMutation();

  const mutate = (enabled: boolean) => {
    if (!id) return;
    const previous = utils.alerts.get.getData({ id });
    if (previous) utils.alerts.get.setData({ id }, { ...previous, enabled });
    const request = enabled ? enable : disable;
    request.mutate(
      { id },
      {
        onError: () => {
          if (previous) utils.alerts.get.setData({ id }, previous);
        },
        onSettled: () => {
          void utils.alerts.get.invalidate({ id });
          void utils.alerts.list.invalidate();
          void utils.alerts.stats.invalidate();
        },
      },
    );
  };

  return { mutate, isPending: enable.isPending || disable.isPending, error: enable.error ?? disable.error };
}
