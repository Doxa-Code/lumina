import { useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { trpc, type RouterOutputs } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo } from '../../lib/utils';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Badge } from '../../components/ui/badge';
import { Notice } from '../../components/ui/notice';
import { FormField } from '../../components/ui/form-field';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { RunbookBody } from '../../components/runbooks/runbook-body';

type Runbook = RouterOutputs['runbooks']['list'][number];

/** How the team handles each kind of error: shown with the error groups their rules match. */
export function RunbooksPage() {
  const { currentProject } = useProjectStore();
  const runbooks = trpc.runbooks.list.useQuery(undefined, { enabled: !!currentProject });
  const [editing, setEditing] = useState<Runbook | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Runbook | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const remove = trpc.runbooks.delete.useMutation({ onSuccess: () => utils.runbooks.list.invalidate() });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Runbooks</h1>
          <p className="text-muted-foreground">What to check and who to call. A runbook shows with every error group whose title has its error text, or that it was pinned to.</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="mr-2 h-4 w-4" />
          New runbook
        </Button>
      </div>

      {runbooks.error && <Notice tone="error">{errorMessageOf(runbooks.error)}</Notice>}
      {remove.error && <Notice tone="error">{errorMessageOf(remove.error)}</Notice>}

      <Card>
        {runbooks.isLoading ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">Loading runbooks…</CardContent>
        ) : !runbooks.data || runbooks.data.length === 0 ? (
          <CardContent className="py-12 text-center">
            <BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <h3 className="font-medium">No runbooks yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Write the steps for the errors your support team sees most.</p>
          </CardContent>
        ) : (
          <ul className="divide-y">
            {runbooks.data.map((runbook) => (
              <li key={runbook.id} className="space-y-3 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="link" className="h-auto p-0 font-medium" onClick={() => setOpen(open === runbook.id ? null : runbook.id)} aria-expanded={open === runbook.id}>
                    {runbook.title}
                  </Button>
                  {runbook.errorTextPattern && <Badge>error text: {runbook.errorTextPattern}</Badge>}
                  {runbook.serviceName && <Badge>service: {runbook.serviceName}</Badge>}
                  {!runbook.errorTextPattern && !runbook.serviceName && <Badge tone="info">pinned by hand</Badge>}
                  <span className="ml-auto text-xs text-muted-foreground">Updated {timeAgo(runbook.updatedAt)}</span>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${runbook.title}`} onClick={() => setEditing(runbook)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${runbook.title}`} onClick={() => setDeleting(runbook)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {open === runbook.id && <RunbookBody body={runbook.body} />}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editing && <RunbookDialog runbook={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(isOpen) => !isOpen && setDeleting(null)}
        title="Delete runbook"
        description={`Delete ${deleting?.title ?? ''}?`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync({ id: deleting.id });
          setDeleting(null);
        }}
      />
    </div>
  );
}

function RunbookDialog({ runbook, onClose }: { runbook: Runbook | null; onClose: () => void }) {
  const [content, setContent] = useState({
    title: runbook?.title ?? '',
    body: runbook?.body ?? '',
    errorTextPattern: runbook?.errorTextPattern ?? '',
    serviceName: runbook?.serviceName ?? '',
  });
  const utils = trpc.useUtils();
  const save = trpc.runbooks.save.useMutation({
    onSuccess: async () => {
      await utils.runbooks.invalidate();
      onClose();
    },
  });
  const field = (name: keyof typeof content) => ({
    value: content[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setContent({ ...content, [name]: event.target.value }),
  });

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{runbook ? `Edit ${runbook.title}` : 'New runbook'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate({
              id: runbook?.id,
              content: { ...content, errorTextPattern: content.errorTextPattern || null, serviceName: content.serviceName || null },
            });
          }}
        >
          <FormField label="Title">{(control) => <Input {...control} placeholder="Card payments declined" required {...field('title')} />}</FormField>
          <FormField label="Steps (Markdown)">{(control) => <Textarea {...control} className="min-h-48" placeholder={'1. Check the PSP status page\n2. ...'} required {...field('body')} />}</FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Show with errors containing (optional)">{(control) => <Input {...control} placeholder="card declined" {...field('errorTextPattern')} />}</FormField>
            <FormField label="Only of the service (optional)">{(control) => <Input {...control} placeholder="checkout" {...field('serviceName')} />}</FormField>
          </div>
          <p className="text-xs text-muted-foreground">Without either, the runbook only shows where you pin it, from the page of an error group.</p>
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
