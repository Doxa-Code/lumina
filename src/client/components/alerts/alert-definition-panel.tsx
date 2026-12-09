import { Database, Plus, Trash2 } from 'lucide-react';
import {
  ALERT_FREQUENCY_OPTIONS,
  ALERT_SEVERITIES,
  ALERT_WINDOW_OPTIONS,
  CALCULATION_OPERATORS,
  FILTER_OPERATORS,
  THRESHOLD_OPERATORS,
  calculationTextOf,
  type AlertDataset,
  type CalculationOperator,
  type QueryFilter,
} from '../../../shared/alert-definition';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { ChoiceSelect } from '../ui/choice-select';
import { CollapsibleSection } from '../ui/collapsible-section';
import { FormField } from '../ui/form-field';
import { Input } from '../ui/input';
import { DATASET_OPTIONS, durationTextOf, fieldOptionsOf, type AlertDraft } from './alert-draft';
import { FieldPicker } from './field-picker';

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

const FILTER_LABELS: Record<QueryFilter['operator'], string> = {
  '=': 'equals',
  '!=': 'not equals',
  '>': '>',
  '>=': '>=',
  '<': '<',
  '<=': '<=',
  contains: 'contains',
  not_contains: 'not contains',
  starts_with: 'starts with',
  ends_with: 'ends with',
};

/** The definition of an alert, section by section: what it reads, what it calculates, when it fires and whom it tells. */
export function AlertDefinitionPanel({ draft, onChange, channels, onCheck, onSave, checking, saving, problem }: AlertDefinitionPanelProps) {
  const { query } = draft;
  const setQuery = (changes: Partial<AlertDraft['query']>) => onChange({ ...draft, query: { ...query, ...changes } });
  const setFilter = (index: number, changes: Partial<QueryFilter>) =>
    setQuery({ filters: query.filters.map((filter, position) => (position === index ? { ...filter, ...changes } : filter)) });

  const changeDataset = (dataset: AlertDataset) =>
    // Another dataset has other fields: what named the old ones no longer applies.
    setQuery({ dataset, filters: [], groupBy: [], calculation: { operator: 'count', field: null } });

  const changeCalculation = (operator: CalculationOperator) => {
    const field = operator === 'count' ? null : (query.calculation.field ?? fieldOptionsOf(query.dataset, 'numeric')[0] ?? '@');
    setQuery({ calculation: { operator, field } });
  };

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
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            <ChoiceSelect aria-label="Dataset" className="flex-1" value={query.dataset} choices={choicesOf(DATASET_OPTIONS)} onValueChange={changeDataset} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-muted-foreground">Filters</span>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Add filter"
                onClick={() => setQuery({ filters: [...query.filters, { field: fieldOptionsOf(query.dataset, 'any')[0] ?? '@', operator: '=', value: '' }] })}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {query.filters.length === 0 && <p className="text-sm text-muted-foreground">Every event of the dataset.</p>}
            {query.filters.map((filter, index) => (
              <div key={index} className="space-y-2 border-l-2 border-border pl-3">
                <FieldPicker aria-label={`Filter ${index + 1} field`} dataset={query.dataset} value={filter.field} onChange={(field) => setFilter(index, { field })} />
                <div className="flex gap-2">
                  <ChoiceSelect
                    aria-label={`Filter ${index + 1} operator`}
                    className="w-40"
                    value={filter.operator}
                    choices={choicesOf(FILTER_OPERATORS, (operator) => FILTER_LABELS[operator])}
                    onValueChange={(operator) => setFilter(index, { operator })}
                  />
                  <Input aria-label={`Filter ${index + 1} value`} value={filter.value} onChange={(event) => setFilter(index, { value: event.target.value })} />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove filter ${index + 1}`}
                    onClick={() => setQuery({ filters: query.filters.filter((_, position) => position !== index) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase text-muted-foreground">Group by</span>
            <div className="flex flex-wrap gap-2">
              {fieldOptionsOf(query.dataset, 'any').map((field) => {
                const grouped = query.groupBy.includes(field);
                return (
                  <Button
                    key={field}
                    size="sm"
                    variant={grouped ? 'default' : 'outline'}
                    aria-pressed={grouped}
                    onClick={() => setQuery({ groupBy: grouped ? query.groupBy.filter((group) => group !== field) : [...query.groupBy, field] })}
                  >
                    {field}
                  </Button>
                );
              })}
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Value">
          <div className="flex gap-2">
            <ChoiceSelect
              aria-label="Calculation"
              className="w-32"
              value={query.calculation.operator}
              choices={choicesOf(CALCULATION_OPERATORS, (operator) => operator.toUpperCase())}
              onValueChange={changeCalculation}
            />
            {query.calculation.operator !== 'count' && (
              <FieldPicker
                aria-label="Calculation field"
                kind="numeric"
                dataset={query.dataset}
                value={query.calculation.field ?? ''}
                onChange={(field) => setQuery({ calculation: { ...query.calculation, field } })}
              />
            )}
          </div>
          <p className="font-mono text-sm text-muted-foreground">{calculationTextOf(query.calculation)}</p>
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
