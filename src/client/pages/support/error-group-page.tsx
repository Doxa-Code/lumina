import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, LifeBuoy, Pin, PinOff } from 'lucide-react';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { browserSessionPath, endUserPath, HELPDESK_SETTINGS_PATH, RUNBOOKS_PATH, tracePath } from '../../lib/app-paths';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Notice } from '../../components/ui/notice';
import { ExternalTextLink, TextLink } from '../../components/ui/text-link';
import { ChoiceSelect } from '../../components/ui/choice-select';
import { CodeBlock } from '../../components/ui/code-block';
import { Markdown } from '../../components/ui/markdown';
import { CopyLinkButton } from '../../components/support/copy-link-button';
import { AssistantPanel } from '../../components/assistant/assistant-panel';
import { pinnableRunbooks, TICKET_ORIGIN_LABELS, ticketTextOf } from './error-group-view';

type ErrorGroupBrief = RouterOutputs['support']['errorGroup'];

/** Everything the support team needs to act on an error group: who it hit, the runbooks, the help desk and the assistant. */
export function ErrorGroupPage() {
  const { errorGroupId = '' } = useParams();
  const { currentProject } = useProjectStore();
  const brief = trpc.support.errorGroup.useQuery({ errorGroupId }, { enabled: !!currentProject && errorGroupId !== '' });
  const explain = trpc.assistant.explainErrorGroup.useMutation();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Link to="/errors" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Errors
          </Link>
          <h1 className="break-words text-2xl font-bold">{brief.data?.title ?? 'Error group'}</h1>
          {brief.data && (
            <div className="flex flex-wrap items-center gap-2">
              {brief.data.type && <Badge>{brief.data.type}</Badge>}
              <Badge tone={brief.data.status === 'resolved' ? 'success' : 'warning'}>{brief.data.status}</Badge>
              {brief.data.services.map((service) => (
                <Badge key={service}>{service}</Badge>
              ))}
            </div>
          )}
        </div>
        <CopyLinkButton />
      </div>

      {brief.error && <Notice tone="error">{errorMessageOf(brief.error)}</Notice>}
      {brief.isLoading && <p className="text-sm text-muted-foreground">Loading the error group…</p>}

      {brief.data && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Fact label="Occurrences" value={brief.data.occurrences.toLocaleString()} />
            <Fact label="First seen" value={timeAgo(brief.data.firstSeenAt)} title={brief.data.firstSeenAt.toLocaleString()} />
            <Fact label="Last seen" value={timeAgo(brief.data.lastSeenAt)} title={brief.data.lastSeenAt.toLocaleString()} />
          </div>

          <LatestOccurrence occurrence={brief.data.latestOccurrence} />

          <AssistantPanel
            description="What this error means, what it does to the customer and what to do next, from the facts and the runbooks."
            actionLabel="Explain"
            onAsk={() => explain.mutate({ errorGroupId })}
            pending={explain.isPending}
            answer={explain.data?.text}
            error={explain.error}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <RunbooksCard errorGroupId={errorGroupId} />
            <HelpdeskCard errorGroupId={errorGroupId} />
          </div>
        </>
      )}
    </div>
  );
}

function Fact({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tabular-nums" title={title}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function LatestOccurrence({ occurrence }: { occurrence: ErrorGroupBrief['latestOccurrence'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Latest occurrence</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!occurrence ? (
          <p className="text-sm text-muted-foreground">Its spans are no longer kept (data retention), so only the numbers above remain.</p>
        ) : (
          <>
            <p className="break-words font-mono text-sm">{occurrence.message}</p>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Detail label="When">{occurrence.occurredAt.toLocaleString()}</Detail>
              <Detail label="Service">
                {occurrence.serviceName}
                {occurrence.release ? ` (release ${occurrence.release})` : ''}
              </Detail>
              <Detail label="End user">{occurrence.endUser ? <TextLink to={endUserPath(occurrence.endUser)}>{occurrence.endUser}</TextLink> : 'Unknown'}</Detail>
              <Detail label="Browser session">
                {occurrence.sessionId ? <TextLink to={browserSessionPath(occurrence.sessionId)}>Open the session and its recording</TextLink> : 'None'}
              </Detail>
              <Detail label="Trace">
                <TextLink to={tracePath(occurrence.traceId)}>{occurrence.traceId}</TextLink>
              </Detail>
            </dl>
            {occurrence.stackTrace && <CodeBlock code={occurrence.stackTrace} title="Stack trace" />}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-all">{children}</dd>
    </div>
  );
}

/** The runbooks shown with the error group, and pinning one by hand. */
function RunbooksCard({ errorGroupId }: { errorGroupId: string }) {
  const utils = trpc.useUtils();
  const shown = trpc.runbooks.forErrorGroup.useQuery({ errorGroupId });
  const all = trpc.runbooks.list.useQuery();
  const pin = trpc.runbooks.pin.useMutation({ onSuccess: () => utils.runbooks.forErrorGroup.invalidate({ errorGroupId }) });
  const [open, setOpen] = useState<string | null>(null);
  const candidates = pinnableRunbooks(all.data ?? [], shown.data ?? []);
  const [chosen, setChosen] = useState('');
  const choice = candidates.some((runbook) => runbook.id === chosen) ? chosen : (candidates[0]?.id ?? '');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BookOpen className="h-4 w-4" aria-hidden="true" /> Runbooks
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {shown.error && <Notice tone="error">{errorMessageOf(shown.error)}</Notice>}
        {pin.error && <Notice tone="error">{errorMessageOf(pin.error)}</Notice>}
        {shown.data && shown.data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No runbook matches this error. Pin one below, or <TextLink to={RUNBOOKS_PATH}>write one</TextLink>.
          </p>
        )}
        <ul className="divide-y border">
          {shown.data?.map((runbook) => (
            <li key={runbook.id} className="space-y-2 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="link" className="h-auto p-0 font-medium" onClick={() => setOpen(open === runbook.id ? null : runbook.id)} aria-expanded={open === runbook.id}>
                  {runbook.title}
                </Button>
                <Badge tone={runbook.reason === 'pinned' ? 'info' : 'neutral'}>{runbook.reason === 'pinned' ? 'pinned' : 'matches its rule'}</Badge>
                {runbook.reason === 'pinned' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto"
                    aria-label={`Unpin ${runbook.title}`}
                    disabled={pin.isPending}
                    onClick={() => pin.mutate({ runbookId: runbook.id, errorGroupId, pinned: false })}
                  >
                    <PinOff className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {open === runbook.id && <Markdown text={runbook.body} />}
            </li>
          ))}
        </ul>
        {candidates.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <ChoiceSelect
              aria-label="Runbook to pin"
              className="min-w-0 flex-1"
              value={choice}
              choices={candidates.map((runbook) => ({ value: runbook.id, label: runbook.title }))}
              onValueChange={setChosen}
            />
            <Button variant="outline" disabled={!choice || pin.isPending} onClick={() => pin.mutate({ runbookId: choice, errorGroupId, pinned: true })}>
              <Pin className="mr-2 h-4 w-4" /> Pin
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** The tickets about the error group: sending it to the help desk, or linking a ticket opened there. */
function HelpdeskCard({ errorGroupId }: { errorGroupId: string }) {
  const utils = trpc.useUtils();
  const integration = trpc.helpdesk.integration.useQuery();
  const tickets = trpc.helpdesk.tickets.useQuery({ errorGroupId });
  const refresh = () => utils.helpdesk.tickets.invalidate({ errorGroupId });
  const [note, setNote] = useState('');
  const [ticketUrl, setTicketUrl] = useState('');
  const send = trpc.helpdesk.send.useMutation({
    onSuccess: () => {
      setNote('');
      return refresh();
    },
  });
  const link = trpc.helpdesk.link.useMutation({
    onSuccess: () => {
      setTicketUrl('');
      return refresh();
    },
  });
  const canSend = integration.data?.enabled === true;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Help desk
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {tickets.data && tickets.data.length > 0 && (
          <ul className="divide-y border">
            {tickets.data.map((ticket) => (
              <li key={ticket.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                {ticket.ticketUrl ? (
                  <ExternalTextLink href={ticket.ticketUrl}>{ticketTextOf(ticket.ticketUrl)}</ExternalTextLink>
                ) : (
                  <span className="text-muted-foreground">{ticketTextOf(null)}</span>
                )}
                <Badge>{TICKET_ORIGIN_LABELS[ticket.origin]}</Badge>
                <span className="ml-auto text-xs text-muted-foreground">{timeAgo(ticket.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}

        {canSend ? (
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              send.mutate({ errorGroupId, note: note.trim() || null });
            }}
          >
            <Textarea aria-label="Note for the ticket" placeholder="Note for the ticket (optional): the customer, what they reported…" value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} />
            <Button type="submit" disabled={send.isPending}>
              {send.isPending ? 'Sending…' : 'Send to help desk'}
            </Button>
          </form>
        ) : (
          integration.isSuccess && (
            <p className="text-sm text-muted-foreground">
              To open tickets from here, <TextLink to={HELPDESK_SETTINGS_PATH}>set up the help desk webhook</TextLink>.
            </p>
          )
        )}
        {send.error && <Notice tone="error">{errorMessageOf(send.error)}</Notice>}

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            link.mutate({ errorGroupId, ticketUrl });
          }}
        >
          <Input aria-label="Ticket link" className="min-w-0 flex-1" placeholder="https://… link of a ticket opened by hand" value={ticketUrl} onChange={(event) => setTicketUrl(event.target.value)} />
          <Button type="submit" variant="outline" disabled={!ticketUrl.trim() || link.isPending}>
            Link ticket
          </Button>
        </form>
        {link.error && <Notice tone="error">{errorMessageOf(link.error)}</Notice>}
      </CardContent>
    </Card>
  );
}
