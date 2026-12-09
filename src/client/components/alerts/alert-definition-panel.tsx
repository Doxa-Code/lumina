import {
  ALERT_FREQUENCY_OPTIONS,
  ALERT_SEVERITIES,
  ALERT_WINDOW_OPTIONS,
  THRESHOLD_OPERATORS,
} from '../../../shared/alert-definition';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { ChoiceSelect } from '../ui/choice-select';
import { CollapsibleSection } from '../ui/collapsible-section';
import { FormField } from '../ui/form-field';
import { Input } from '../ui/input';
import { durationTextOf, type AlertDraft } from './alert-draft';
import { QueryCalculationFields, QuerySourceFields } from './query-fields';

export interface ChannelOption {
  id: string;
  name: string;
  type: string;
}

interface AlertDefinitionPanelProps {
  draft: AlertDraft;
  onChange: (draft: AlertDraft) => void;
  channels: readonly ChannelOption[];
  onCheck: () => void;
  onSave: () => void;
  checking: boolean;
  saving: boolean;
  /** What stops the draft from being checked or saved, shown above the buttons. */
  problem: string | null;
}

const choicesOf = <V extends string>(values: readonly V[], label: (value: V) => string = (value) => value) =>
  values.map((value) => ({ value, label: label(value) }));

const minutesChoices = (options: readonly number[], current: number) =>
  [...new Set([...options, current])].sort((a, b) => a - b).map((minutes) => ({ value: String(minutes), label: durationTextOf(minutes) }));

/** The definition of an alert, section by section: what it reads, what it calculates, when it fires and whom it tells. */
export function AlertDefinitionPanel({ draft, onChange, channels, onCheck, onSave, checking, saving, problem }: AlertDefinitionPanelProps) {
  const setQuery = (query: AlertDraft['query']) => onChange({ ...draft, query });

  const toggleChannel = (id: string, checked: boolean) =>
    onChange({ ...draft, channelIds: checked ? [...draft.channelIds, id] : draft.channelIds.filter((channel) => channel !== id) });

  return (
    <div className="flex h-full flex-col border-2 border-border bg-card">
      <div className="flex-1 overflow-y-auto">
        <CollapsibleSection title="Details">
          <FormField label="Name">{(control) => <Input {...control} value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} />}</FormField>
          <FormField label="Description">
            {(control) => <Input {...control} value={draft.description} onChange={(event) => onChange({ ...draft, description: event.target.value })} />}
          </FormField>
          <FormField label="Severity">
            {(control) => (
              <ChoiceSelect id={control.id} value={draft.severity} choices={choicesOf(ALERT_SEVERITIES)} onValueChange={(severity) => onChange({ ...draft, severity })} />
            )}
          </FormField>
        </CollapsibleSection>

        <CollapsibleSection title="Query">
          <QuerySourceFields query={draft.query} onChange={setQuery} />
        </CollapsibleSection>

        <CollapsibleSection title="Value">
          <QueryCalculationFields query={draft.query} onChange={setQuery} />
        </CollapsibleSection>

        <CollapsibleSection title="Threshold">
          <div className="flex gap-2">
            <ChoiceSelect
              aria-label="Threshold operator"
              className="w-24"
              value={draft.threshold.operator}
              choices={choicesOf(THRESHOLD_OPERATORS)}
              onValueChange={(operator) => onChange({ ...draft, threshold: { ...draft.threshold, operator } })}
            />
            <Input
              aria-label="Threshold value"
              type="number"
              value={Number.isFinite(draft.threshold.value) ? draft.threshold.value : ''}
              onChange={(event) => onChange({ ...draft, threshold: { ...draft.threshold, value: event.target.value === '' ? Number.NaN : Number(event.target.value) } })}
            />
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Window">
          <ChoiceSelect
            aria-label="Window"
            value={String(draft.windowMinutes)}
            choices={minutesChoices(ALERT_WINDOW_OPTIONS, draft.windowMinutes)}
            onValueChange={(minutes) => onChange({ ...draft, windowMinutes: Number(minutes) })}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Frequency">
          <ChoiceSelect
            aria-label="Frequency"
            value={String(draft.frequencyMinutes)}
            choices={minutesChoices(ALERT_FREQUENCY_OPTIONS, draft.frequencyMinutes).map((choice) => ({ ...choice, label: `Every ${choice.label}` }))}
            onValueChange={(minutes) => onChange({ ...draft, frequencyMinutes: Number(minutes) })}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Channel">
          {channels.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No notification channels yet. Add one in Alerts › Channels to be notified.
            </p>
          ) : (
            channels.map((channel) => (
              <label key={channel.id} className="flex cursor-pointer items-center gap-3 text-sm">
                <Checkbox checked={draft.channelIds.includes(channel.id)} onChange={(event) => toggleChannel(channel.id, event.target.checked)} />
                <span>{channel.name}</span>
                <span className="font-mono text-xs uppercase text-muted-foreground">{channel.type}</span>
              </label>
            ))
          )}
        </CollapsibleSection>
      </div>

      <div className="space-y-3 border-t-2 border-border p-4">
        {problem && <p className="text-sm text-destructive">{problem}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onCheck} disabled={checking || problem !== null}>
            {checking ? 'Checking…' : 'Check alert'}
          </Button>
          <Button onClick={onSave} disabled={saving || problem !== null}>
            {saving ? 'Saving…' : 'Save alert'}
          </Button>
        </div>
      </div>
    </div>
  );
}
