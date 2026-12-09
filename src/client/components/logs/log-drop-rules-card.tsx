import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { LOG_DROP_RULE_KINDS, type LogDropRuleKind } from '../../../shared/log-drop-rules';
import { errorMessageOf } from '../../lib/error-messages';
import { trpc } from '../../lib/trpc';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ChoiceSelect } from '../ui/choice-select';
import { Input } from '../ui/input';

const KIND_LABELS: Record<LogDropRuleKind, { label: string; placeholder: string; meaning: string }> = {
  service: { label: 'Drop service', placeholder: 'healthcheck', meaning: 'Every log of this service is dropped' },
  node: { label: 'Drop node', placeholder: 'ip-10-0-1-12', meaning: 'Every log of this node (host.name or k8s.node.name) is dropped' },
  field: { label: 'Remove field', placeholder: 'user.password', meaning: 'This attribute is removed from every log' },
};

const KIND_CHOICES = LOG_DROP_RULE_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind].label }));

/** The drop rules of the project: logs the ingestion drops, or fields it removes, before storing. */
export function LogDropRulesCard() {
  const utils = trpc.useUtils();
  const rules = trpc.logs.dropRules.useQuery();
  const [kind, setKind] = useState<LogDropRuleKind>('service');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = trpc.logs.addDropRule.useMutation({
    onSuccess: (rule) => {
      utils.logs.dropRules.setData(undefined, (current) => [...(current ?? []), rule]);
      setValue('');
    },
    onError: (failure) => setError(errorMessageOf(failure)),
  });

  const remove = trpc.logs.removeDropRule.useMutation({
    // Removed on screen at once; put back if the server refuses.
    onMutate: async ({ id }) => {
      await utils.logs.dropRules.cancel();
      const previous = utils.logs.dropRules.getData();
      utils.logs.dropRules.setData(undefined, (current) => current?.filter((rule) => rule.id !== id));
      return { previous };
    },
    onError: (failure, _input, context) => {
      utils.logs.dropRules.setData(undefined, context?.previous);
      setError(errorMessageOf(failure));
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log drop rules</CardTitle>
        <CardDescription>Applied when logs arrive, before they are stored: dropped logs never count against storage.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            add.mutate({ kind, value });
          }}
        >
          <ChoiceSelect aria-label="Rule" value={kind} choices={KIND_CHOICES} onValueChange={setKind} className="w-44" />
          <Input
            aria-label={KIND_LABELS[kind].label}
            placeholder={KIND_LABELS[kind].placeholder}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            className="min-w-[12rem] flex-1 font-mono"
            aria-invalid={error !== null}
          />
          <Button type="submit" disabled={value.trim() === '' || add.isPending}>
            {add.isPending ? 'Adding...' : 'Add rule'}
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">{KIND_LABELS[kind].meaning}.</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {rules.isLoading && <p className="text-sm text-muted-foreground">Loading rules...</p>}
        {rules.error && <p className="text-sm text-destructive">{errorMessageOf(rules.error)}</p>}
        {rules.data?.length === 0 && <p className="text-sm text-muted-foreground">No rules: every log is stored as it arrives.</p>}
        {rules.data && rules.data.length > 0 && (
          <ul className="divide-y divide-border border-2 border-border">
            {rules.data.map((rule) => (
              <li key={rule.id} className="flex items-center gap-3 px-3 py-2">
                <Badge tone={rule.kind === 'field' ? 'info' : 'warning'}>{KIND_LABELS[rule.kind].label}</Badge>
                <span className="min-w-0 flex-1 truncate font-mono text-sm">{rule.value}</span>
                <Button type="button" variant="ghost" size="sm" aria-label={`Delete rule ${rule.value}`} onClick={() => remove.mutate({ id: rule.id })}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
