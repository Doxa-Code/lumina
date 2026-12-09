import { Database, Plus, Trash2 } from 'lucide-react';
import {
  CALCULATION_OPERATORS,
  FILTER_OPERATORS,
  calculationTextOf,
  type AlertDataset,
  type AlertQueryDefinition,
  type CalculationOperator,
  type QueryFilter,
} from '../../../shared/alert-definition';
import { Button } from '../ui/button';
import { ChoiceSelect } from '../ui/choice-select';
import { Input } from '../ui/input';
import { DATASET_OPTIONS, fieldOptionsOf } from './alert-draft';
import { FieldPicker } from './field-picker';

const choicesOf = <V extends string>(values: readonly V[], label: (value: V) => string = (value) => value) =>
  values.map((value) => ({ value, label: label(value) }));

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

interface QueryFieldsProps {
  query: AlertQueryDefinition;
  onChange: (query: AlertQueryDefinition) => void;
}

/** What a query reads: its dataset, its filters and the fields it groups by. Shared by the alert page and the query widget. */
export function QuerySourceFields({ query, onChange }: QueryFieldsProps) {
  const setQuery = (changes: Partial<AlertQueryDefinition>) => onChange({ ...query, ...changes });
  const setFilter = (index: number, changes: Partial<QueryFilter>) =>
    setQuery({ filters: query.filters.map((filter, position) => (position === index ? { ...filter, ...changes } : filter)) });

  const changeDataset = (dataset: AlertDataset) =>
    // Another dataset has other fields: what named the old ones no longer applies.
    setQuery({ dataset, filters: [], groupBy: [], calculation: { operator: 'count', field: null } });

  return (
    <>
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
    </>
  );
}

/** How a query folds the events of a group into one number, written below as the alert page shows it. */
export function QueryCalculationFields({ query, onChange }: QueryFieldsProps) {
  const changeCalculation = (operator: CalculationOperator) => {
    const field = operator === 'count' ? null : (query.calculation.field ?? fieldOptionsOf(query.dataset, 'numeric')[0] ?? '@');
    onChange({ ...query, calculation: { operator, field } });
  };

  return (
    <>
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
            onChange={(field) => onChange({ ...query, calculation: { ...query.calculation, field } })}
          />
        )}
      </div>
      <p className="font-mono text-sm text-muted-foreground">{calculationTextOf(query.calculation)}</p>
    </>
  );
}
