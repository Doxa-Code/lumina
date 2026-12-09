import { Minus, Plus } from 'lucide-react';
import { attributeClause, fieldClause } from '../../../shared/log-query-text';
import { trpc } from '../../lib/trpc';
import { formatNumber } from '../../lib/utils';
import { Button } from '../ui/button';
import { CollapsibleSection } from '../ui/collapsible-section';

interface Search {
  query: string;
  from: Date;
  to: Date;
}

interface LogFieldsPanelProps {
  search: Search;
  onAddClause: (clause: string) => void;
}

/** A field of the panel: the name the server reads its values by and how a value becomes a clause. */
interface PanelField {
  label: string;
  name: string;
  clauseOf: (value: string, exclude: boolean) => string | null;
}

const LEVEL: PanelField = { label: 'Level', name: 'level', clauseOf: (value, exclude) => fieldClause('level', value, exclude) };
const SERVICE: PanelField = { label: 'Service', name: 'service', clauseOf: (value, exclude) => fieldClause('service', value, exclude) };
const attributeField = (key: string): PanelField => ({
  label: key,
  name: `@${key}`,
  clauseOf: (value, exclude) => attributeClause(key, value, exclude),
});

/** The fields of the logs in the period, with the most frequent values among the logs of the search. */
export function LogFieldsPanel({ search, onAddClause }: LogFieldsPanelProps) {
  const fields = trpc.logs.fields.useQuery({ from: search.from, to: search.to });

  return (
    <nav aria-label="Log fields" className="min-w-0">
      <FieldSection field={LEVEL} search={search} onAddClause={onAddClause} defaultOpen />
      <FieldSection field={SERVICE} search={search} onAddClause={onAddClause} defaultOpen />
      {fields.data?.map((field) => (
        <FieldSection
          key={field.key}
          field={attributeField(field.key)}
          search={search}
          onAddClause={onAddClause}
          title={
            <span className="flex min-w-0 flex-1 items-center justify-between gap-2 normal-case tracking-normal">
              <span className="truncate font-mono font-normal">{field.key}</span>
              <span className="text-xs font-normal text-muted-foreground">{formatNumber(field.count)}</span>
            </span>
          }
        />
      ))}
      {fields.isLoading && <p className="px-4 py-3 text-sm text-muted-foreground">Loading fields...</p>}
      {fields.data?.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">No attributes in this period.</p>}
    </nav>
  );
}

function FieldSection({
  field,
  search,
  onAddClause,
  defaultOpen = false,
  title,
}: {
  field: PanelField;
  search: Search;
  onAddClause: (clause: string) => void;
  defaultOpen?: boolean;
  title?: React.ReactNode;
}) {
  return (
    <CollapsibleSection title={title ?? field.label} defaultOpen={defaultOpen}>
      <FieldValues field={field} search={search} onAddClause={onAddClause} />
    </CollapsibleSection>
  );
}

function FieldValues({ field, search, onAddClause }: { field: PanelField; search: Search; onAddClause: (clause: string) => void }) {
  const values = trpc.logs.fieldValues.useQuery({ ...search, field: field.name }, { retry: false });

  if (values.isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (values.error) return <p className="text-sm text-muted-foreground">Fix the search to see the values.</p>;
  if (!values.data || values.data.values.length === 0) return <p className="text-sm text-muted-foreground">No values in this search.</p>;

  const top = values.data.values[0].count;
  return (
    <ul className="space-y-1">
      {values.data.values.map((value) => {
        const include = field.clauseOf(value.value, false);
        const exclude = field.clauseOf(value.value, true);
        return (
          <li key={value.value} className="group relative flex items-center gap-1 text-sm">
            <span className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${(value.count / top) * 100}%` }} aria-hidden />
            <span className="relative min-w-0 flex-1 truncate px-1 font-mono" title={value.value}>
              {value.value === '' ? '(empty)' : value.value}
            </span>
            <span className="relative text-xs text-muted-foreground">{formatNumber(value.count)}</span>
            {include && exclude && (
              <span className="relative flex">
                <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label={`Only ${field.label} ${value.value}`} onClick={() => onAddClause(include)}>
                  <Plus className="h-3 w-3" />
                </Button>
                <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label={`Exclude ${field.label} ${value.value}`} onClick={() => onAddClause(exclude)}>
                  <Minus className="h-3 w-3" />
                </Button>
              </span>
            )}
          </li>
        );
      })}
      <li className="pt-1 text-xs text-muted-foreground">Among the newest {formatNumber(values.data.sampled)} logs of the search</li>
    </ul>
  );
}
