import type { AlertDataset } from '../../../shared/alert-definition';
import { ChoiceSelect } from '../ui/choice-select';
import { Input } from '../ui/input';
import { fieldOptionsOf } from './alert-draft';

const ATTRIBUTE = '__attribute__';

interface FieldPickerProps {
  dataset: AlertDataset;
  /** A column of the dataset, `@key` for an attribute, or empty when none was picked. */
  value: string;
  onChange: (field: string) => void;
  /** A calculation reads only the columns that hold numbers (or an attribute). */
  kind?: 'any' | 'numeric';
  'aria-label': string;
}

/** Picks a column of the dataset, or an attribute written by name. */
export function FieldPicker({ dataset, value, onChange, kind = 'any', ...props }: FieldPickerProps) {
  const columns = fieldOptionsOf(dataset, kind);
  const isAttribute = value.startsWith('@') || (value !== '' && !columns.includes(value));
  const choices = [...columns.map((column) => ({ value: column, label: column })), { value: ATTRIBUTE, label: 'Attribute (@name)' }];

  return (
    <div className="flex min-w-0 flex-1 gap-2">
      <ChoiceSelect
        aria-label={props['aria-label']}
        className="min-w-0 flex-1"
        value={isAttribute ? ATTRIBUTE : value || (columns[0] ?? ATTRIBUTE)}
        choices={choices}
        onValueChange={(choice) => onChange(choice === ATTRIBUTE ? '@' : choice)}
      />
      {isAttribute && (
        <Input
          aria-label={`${props['aria-label']}: attribute name`}
          className="min-w-0 flex-1"
          placeholder="@billedDuration"
          value={value}
          onChange={(event) => {
            const typed = event.target.value.trim();
            onChange(typed.startsWith('@') ? typed : `@${typed}`);
          }}
        />
      )}
    </div>
  );
}
