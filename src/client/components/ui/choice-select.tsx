import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

export interface Choice<V extends string> {
  value: V;
  label: string;
}

interface ChoiceSelectProps<V extends string> {
  value: V;
  choices: ReadonlyArray<Choice<V>>;
  onValueChange: (value: V) => void;
  /** Names the select for screen readers when no label points to it. */
  'aria-label'?: string;
  /** Shown while the value is none of the choices. */
  placeholder?: string;
  id?: string;
  className?: string;
}

/** A select over a fixed list of choices, typed by the values it offers. */
export function ChoiceSelect<V extends string>({ value, choices, onValueChange, className, id, placeholder = 'Select…', ...props }: ChoiceSelectProps<V>) {
  const offered = choices.some((choice) => choice.value === value);
  return (
    <Select
      value={offered ? value : ''}
      onValueChange={(selected) => {
        const choice = choices.find((candidate) => candidate.value === selected);
        if (choice) onValueChange(choice.value);
      }}
    >
      <SelectTrigger id={id} className={className} aria-label={props['aria-label']}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {choices.map((choice) => (
          <SelectItem key={choice.value} value={choice.value}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
