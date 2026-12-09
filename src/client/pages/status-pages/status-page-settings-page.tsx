import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { ExternalTextLink } from '../../components/ui/text-link';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Badge } from '../../components/ui/badge';
import { Checkbox } from '../../components/ui/checkbox';
import { Notice } from '../../components/ui/notice';
import { FormField } from '../../components/ui/form-field';
import { ChoiceSelect } from '../../components/ui/choice-select';
import { INCIDENT_STATUS_LABEL, type IncidentStatus, statusPageUrl } from './status-view';
import { PageHeader } from '../../components/ui/page-header';

type Incident = RouterOutputs['statusPages']['incidents'][number];

const IMPACT_CHOICES = [
  { value: 'degraded', label: 'Degraded' },
  { value: 'outage', label: 'Outage' },
] as const;
const STATUS_CHOICES = (['investigating', 'identified', 'monitoring', 'resolved'] as const).map((value) => ({ value, label: INCIDENT_STATUS_LABEL[value] }));

/** The public status page of the project: its address and text, and the incidents told on it. */
export function StatusPageSettingsPage() {
  const { currentProject } = useProjectStore();
  const settings = trpc.statusPages.settings.useQuery(undefined, { enabled: !!currentProject });
  const incidents = trpc.statusPages.incidents.useQuery(undefined, { enabled: !!currentProject });
  const utils = trpc.useUtils();
  const [form, setForm] = useState({ slug: '', title: '', description: '', published: false });
  const [saved, setSaved] = useState(false);
  const save = trpc.statusPages.save.useMutation({
    onSuccess: async () => {
      await utils.statusPages.settings.invalidate();
      setSaved(true);
    },
  });

  // The form follows the saved page (or, before there is one, the project) each time it loads, during render rather than in an effect.
  const [loaded, setLoaded] = useState<{ data: typeof settings.data; project: typeof currentProject } | null>(null);
  if (!loaded || settings.data !== loaded.data || currentProject !== loaded.project) {
    setLoaded({ data: settings.data, project: currentProject });
    if (settings.data) setForm({ slug: settings.data.slug, title: settings.data.title, description: settings.data.description ?? '', published: settings.data.published });
    else if (settings.data === null && currentProject) setForm((current) => (current.slug ? current : { ...current, slug: currentProject.slug, title: `${currentProject.name} status` }));
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Status page" description="A public page for your customers: the monitors marked to be shown and the incidents you post." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            Page
            {settings.data?.published && <Badge tone="success">Published</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setSaved(false);
              save.mutate({ ...form, description: form.description || null });
            }}
          >
            <FormField label="Address">
              {(control) => (
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-sm text-muted-foreground">{window.location.origin}/status/</span>
                  <Input {...control} value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} required />
                </div>
              )}
            </FormField>
            <FormField label="Title">{(control) => <Input {...control} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />}</FormField>
            <FormField label="Description (optional)">
              {(control) => <Textarea {...control} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />}
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.published} onChange={() => setForm({ ...form, published: !form.published })} />
              Published: anyone with the address can read it
            </label>
            {save.error && <Notice tone="error">{errorMessageOf(save.error)}</Notice>}
            {saved && <Notice tone="success">Status page saved.</Notice>}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save'}
              </Button>
              {settings.data?.published && (
                <span className="text-sm">
                  <ExternalTextLink href={statusPageUrl(window.location.origin, settings.data.slug)}>Open the public page</ExternalTextLink>
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <OpenIncidentCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Incidents of the last 90 days</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {incidents.error && <Notice tone="error">{errorMessageOf(incidents.error)}</Notice>}
          {incidents.data?.length === 0 && <p className="text-sm text-muted-foreground">No incidents.</p>}
          {incidents.data?.map((incident) => <IncidentItem key={incident.id} incident={incident} />)}
        </CardContent>
      </Card>
    </div>
  );
}

function OpenIncidentCard() {
  const [report, setReport] = useState({ title: '', impact: 'degraded' as 'degraded' | 'outage', message: '' });
  const utils = trpc.useUtils();
  const open = trpc.statusPages.openIncident.useMutation({
    onSuccess: async () => {
      await utils.statusPages.incidents.invalidate();
      setReport({ title: '', impact: 'degraded', message: '' });
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          Open an incident
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            open.mutate(report);
          }}
        >
          <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
            <FormField label="Title">{(control) => <Input {...control} placeholder="Checkout is slow" value={report.title} onChange={(event) => setReport({ ...report, title: event.target.value })} required />}</FormField>
            <FormField label="Impact">
              {(control) => <ChoiceSelect id={control.id} value={report.impact} choices={IMPACT_CHOICES} onValueChange={(impact) => setReport({ ...report, impact })} />}
            </FormField>
          </div>
          <FormField label="What customers should know">
            {(control) => <Textarea {...control} value={report.message} onChange={(event) => setReport({ ...report, message: event.target.value })} required />}
          </FormField>
          {open.error && <Notice tone="error">{errorMessageOf(open.error)}</Notice>}
          <Button type="submit" disabled={open.isPending}>
            {open.isPending ? 'Opening…' : 'Open incident'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function IncidentItem({ incident }: { incident: Incident }) {
  const [status, setStatus] = useState<IncidentStatus>(incident.status === 'investigating' ? 'identified' : incident.status);
  const [message, setMessage] = useState('');
  const utils = trpc.useUtils();
  const post = trpc.statusPages.postUpdate.useMutation({
    onSuccess: async () => {
      await utils.statusPages.incidents.invalidate();
      setMessage('');
    },
  });
  return (
    <article className="space-y-3 border-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{incident.title}</span>
        <Badge tone={incident.impact === 'outage' ? 'danger' : 'warning'}>{incident.impact}</Badge>
        <Badge tone={incident.status === 'resolved' ? 'success' : 'neutral'}>{INCIDENT_STATUS_LABEL[incident.status]}</Badge>
        <span className="ml-auto text-xs text-muted-foreground">Started {new Date(incident.startedAt).toLocaleString()}</span>
      </div>
      <ol className="space-y-1 text-sm">
        {incident.updates.map((update) => (
          <li key={update.id}>
            <span className="font-medium">{INCIDENT_STATUS_LABEL[update.status]}</span> — {update.message}{' '}
            <span className="text-xs text-muted-foreground">{new Date(update.postedAt).toLocaleString()}</span>
          </li>
        ))}
      </ol>
      {incident.status !== 'resolved' && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            post.mutate({ incidentId: incident.id, status, message });
          }}
        >
          <ChoiceSelect aria-label="New status" className="w-40" value={status} choices={STATUS_CHOICES} onValueChange={setStatus} />
          <Input aria-label="Update" className="min-w-0 flex-1" placeholder="What changed" value={message} onChange={(event) => setMessage(event.target.value)} required />
          <Button type="submit" variant="outline" disabled={post.isPending}>
            Post update
          </Button>
          {post.error && <Notice tone="error">{errorMessageOf(post.error)}</Notice>}
        </form>
      )}
    </article>
  );
}
