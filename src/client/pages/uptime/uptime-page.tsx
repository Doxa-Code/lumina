import { useState } from 'react';
import { Activity, Pencil, Plus, Trash2 } from 'lucide-react';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Checkbox } from '../../components/ui/checkbox';
import { Notice } from '../../components/ui/notice';
import { FormField } from '../../components/ui/form-field';
import { ChoiceSelect } from '../../components/ui/choice-select';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { UptimeBars } from '../../components/uptime/uptime-bars';
import { formatUptime, UPTIME_STATE_LABEL } from '../../components/uptime/uptime-view';
import { draftOf, EMPTY_MONITOR, INTERVAL_CHOICES, type MonitorDraft, settingsOf } from './uptime-monitor-form';

type Monitor = RouterOutputs['uptime']['list'][number];

const STATE_TONE = { pending: 'neutral', up: 'success', down: 'danger' } as const;

/** URLs checked from Tracklime every interval, with 30 days of uptime. */
export function UptimePage() {
  const { currentProject } = useProjectStore();
  const monitors = trpc.uptime.list.useQuery(undefined, { enabled: !!currentProject, refetchInterval: 60_000 });
  const [editing, setEditing] = useState<Monitor | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Monitor | null>(null);
  const utils = trpc.useUtils();
  const deleteMonitor = trpc.uptime.delete.useMutation({ onSuccess: () => utils.uptime.list.invalidate() });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Uptime</h1>
          <p className="text-muted-foreground">
            Is your application answering? Each URL is checked from Tracklime; two failures in a row notify the chosen channels.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="mr-2 h-4 w-4" />
          Add monitor
        </Button>
      </div>

      {monitors.error && <Notice tone="error">{errorMessageOf(monitors.error)}</Notice>}
      {deleteMonitor.error && <Notice tone="error">{errorMessageOf(deleteMonitor.error)}</Notice>}

      <Card>
        {monitors.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">Loading monitors…</CardContent>
        ) : !monitors.data || monitors.data.length === 0 ? (
          <CardContent className="py-12 text-center">
            <Activity className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="font-medium">No monitors yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Add the health URL of each public service, such as https://api.example.com/health.</p>
          </CardContent>
        ) : (
          <ul className="divide-y">
            {monitors.data.map((monitor) => (
              <li key={monitor.id} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={STATE_TONE[monitor.state]}>{UPTIME_STATE_LABEL[monitor.state]}</Badge>
                  <span className="font-medium">{monitor.name}</span>
                  <span className="truncate font-mono text-sm text-muted-foreground">{monitor.url}</span>
                  {monitor.shownOnStatusPage && <Badge tone="info">On status page</Badge>}
                  <span className="ml-auto text-sm">{formatUptime(monitor.uptime)} in 30 days</span>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${monitor.name}`} onClick={() => setEditing(monitor)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${monitor.name}`} onClick={() => setDeleting(monitor)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <UptimeBars days={monitor.dailyUptime} />
                <p className="text-xs text-muted-foreground">
                  {monitor.lastCheckedAt ? `Last checked ${timeAgo(monitor.lastCheckedAt)}` : 'Not checked yet: the first check runs within a minute.'}
                  {monitor.stateChangedAt && ` · ${UPTIME_STATE_LABEL[monitor.state]} since ${new Date(monitor.stateChangedAt).toLocaleString()}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editing && <MonitorDialog monitor={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete monitor"
        description={`Delete ${deleting?.name ?? ''} and its check history?`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={async () => {
          if (deleting) await deleteMonitor.mutateAsync({ id: deleting.id });
          setDeleting(null);
        }}
      />
    </div>
  );
}

function MonitorDialog({ monitor, onClose }: { monitor: Monitor | null; onClose: () => void }) {
  const [draft, setDraft] = useState<MonitorDraft>(monitor ? draftOf(monitor) : EMPTY_MONITOR);
  const channels = trpc.alerts.listChannels.useQuery({});
  const utils = trpc.useUtils();
  const save = trpc.uptime.save.useMutation({
    onSuccess: async () => {
      await utils.uptime.list.invalidate();
      onClose();
    },
  });
  const text = (name: 'name' | 'url' | 'expectedStatusMin' | 'expectedStatusMax' | 'timeoutSeconds') => ({
    value: draft[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [name]: event.target.value }),
  });
  const toggleChannel = (id: string) =>
    setDraft({
      ...draft,
      notificationChannelIds: draft.notificationChannelIds.includes(id) ? draft.notificationChannelIds.filter((channelId) => channelId !== id) : [...draft.notificationChannelIds, id],
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{monitor ? `Edit ${monitor.name}` : 'Add monitor'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ id: monitor?.id, settings: settingsOf(draft) });
          }}
        >
          <FormField label="Name">{(control) => <Input {...control} placeholder="Checkout API" required {...text('name')} />}</FormField>
          <FormField label="URL">{(control) => <Input {...control} type="url" required {...text('url')} />}</FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Lowest expected status">{(control) => <Input {...control} type="number" min={100} max={599} {...text('expectedStatusMin')} />}</FormField>
            <FormField label="Highest expected status">{(control) => <Input {...control} type="number" min={100} max={599} {...text('expectedStatusMax')} />}</FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Check">
              {(control) => (
                <ChoiceSelect id={control.id} value={draft.intervalMinutes} choices={INTERVAL_CHOICES} onValueChange={(intervalMinutes) => setDraft({ ...draft, intervalMinutes })} />
              )}
            </FormField>
            <FormField label="Timeout (seconds)">{(control) => <Input {...control} type="number" min={1} max={30} step="0.5" {...text('timeoutSeconds')} />}</FormField>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={draft.shownOnStatusPage} onChange={() => setDraft({ ...draft, shownOnStatusPage: !draft.shownOnStatusPage })} />
            Show on the public status page
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Notify when it goes down or recovers</legend>
            {channels.data && channels.data.length === 0 && <p className="text-sm text-muted-foreground">No notification channels yet: add one under Alerts → Channels.</p>}
            {channels.data?.map((channel) => (
              <label key={channel.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={draft.notificationChannelIds.includes(channel.id)} onChange={() => toggleChannel(channel.id)} />
                {channel.name} <span className="text-muted-foreground">({channel.type})</span>
              </label>
            ))}
          </fieldset>
          {save.error && <Notice tone="error">{errorMessageOf(save.error)}</Notice>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
