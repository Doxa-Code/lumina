import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Eye, EyeOff, LifeBuoy, RefreshCw } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Checkbox } from '../../components/ui/checkbox';
import { Badge } from '../../components/ui/badge';
import { Notice } from '../../components/ui/notice';
import { FormField } from '../../components/ui/form-field';
import { CodeBlock } from '../../components/ui/code-block';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { TextLink } from '../../components/ui/text-link';
import { contextApiCurl, maskedSecret, SIGNATURE_CHECK_SNIPPET, TICKET_REQUEST_EXAMPLE } from './helpdesk-snippets';

/** The project's help desk: where "Send to help desk" posts, the secret that signs it, and the API to read an end user. */
export function HelpdeskSettingsPage() {
  const { currentProject } = useProjectStore();
  const integration = trpc.helpdesk.integration.useQuery(undefined, { enabled: !!currentProject });
  const utils = trpc.useUtils();
  const [form, setForm] = useState({ webhookUrl: '', enabled: true });
  const [saved, setSaved] = useState(false);
  const [rotating, setRotating] = useState(false);
  const save = trpc.helpdesk.saveIntegration.useMutation({
    onSuccess: async () => {
      setSaved(true);
      await utils.helpdesk.integration.invalidate();
    },
  });

  // The form follows the integration each time it loads, during render rather than in an effect.
  const [loadedIntegration, setLoadedIntegration] = useState<typeof integration.data>(undefined);
  if (integration.data !== loadedIntegration) {
    setLoadedIntegration(integration.data);
    if (integration.data) setForm({ webhookUrl: integration.data.webhookUrl, enabled: integration.data.enabled });
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-1">
        <Link to="/settings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Settings
        </Link>
        <h1 className="text-2xl font-bold">Help desk</h1>
        <p className="text-muted-foreground">
          Any help desk that receives webhooks (Zendesk, Freshdesk, Intercom, your own) can get tickets from the page of an error group, with the end user, the
          stack trace and links back here.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Webhook
            {integration.data && <Badge tone={integration.data.enabled ? 'success' : 'neutral'}>{integration.data.enabled ? 'On' : 'Off'}</Badge>}
          </CardTitle>
          <CardDescription>Tracklime posts the error group as JSON to this address, signed with the secret below.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setSaved(false);
              save.mutate({ ...form, rotateSecret: false });
            }}
          >
            <FormField label="Webhook URL">
              {(control) => (
                <Input
                  {...control}
                  type="url"
                  placeholder="https://desk.example.com/hooks/tracklime"
                  value={form.webhookUrl}
                  onChange={(event) => setForm({ ...form, webhookUrl: event.target.value })}
                  required
                />
              )}
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.enabled} onChange={() => setForm({ ...form, enabled: !form.enabled })} />
              On: show "Send to help desk" on the error groups
            </label>
            {save.error && <Notice tone="error">{errorMessageOf(save.error)}</Notice>}
            {saved && !save.error && <Notice tone="success">Saved.</Notice>}
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {integration.data && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Signing secret</CardTitle>
            <CardDescription>
              Every request carries <code className="font-mono">X-Tracklime-Signature: sha256=…</code>, the HMAC-SHA256 of the body with this secret. Check it before
              trusting the request. Changed {timeAgo(integration.data.updatedAt)}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SecretField secret={integration.data.signingSecret} />
            <Button variant="outline" onClick={() => setRotating(true)}>
              <RefreshCw className="mr-2 h-4 w-4" /> New secret
            </Button>
            <CodeBlock code={SIGNATURE_CHECK_SNIPPET} language="javascript" title="Checking the signature (Node.js)" />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What the webhook receives</CardTitle>
          <CardDescription>
            A POST with this JSON. Answer any 2xx to accept it; answer <code className="font-mono">{'{ "ticketUrl": "https://…" }'}</code> to show the ticket on
            the error group. Tracklime waits up to 10 seconds.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock code={TICKET_REQUEST_EXAMPLE} language="json" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reading an end user from the help desk</CardTitle>
          <CardDescription>
            To show what a customer went through next to their ticket, call this endpoint with a key that has the <strong>read</strong> permission (create one in{' '}
            <TextLink to="/settings/api-keys">API Keys</TextLink>). It answers the requests and logs of the last 7 days; pass <code className="font-mono">from</code>{' '}
            and <code className="font-mono">to</code> (ISO dates, up to 31 days) for another period.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock code={contextApiCurl(window.location.origin)} language="bash" />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={rotating}
        onOpenChange={setRotating}
        title="New signing secret"
        description="The current secret stops working at once: update it in your help desk right after."
        confirmLabel="Make a new secret"
        onConfirm={async () => {
          await save.mutateAsync({ ...form, rotateSecret: true });
          setRotating(false);
        }}
      />
    </div>
  );
}

function SecretField({ secret }: { secret: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 break-all bg-muted p-3 font-mono text-sm">{shown ? secret : maskedSecret(secret)}</code>
      <Button variant="outline" size="icon" aria-label={shown ? 'Hide the secret' : 'Show the secret'} onClick={() => setShown(!shown)}>
        {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Button>
      <Button variant="outline" size="icon" aria-label="Copy the secret" onClick={copy}>
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}
