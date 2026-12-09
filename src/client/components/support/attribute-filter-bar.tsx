import { useState } from 'react';
import { Filter, X } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { addAttributeFilter, removeAttributeFilter } from './attribute-filter-list';

interface AttributeFilterBarProps {
  /** The applied filters, `key=value`, as they are in the address. */
  filters: readonly string[];
  onChange: (filters: string[]) => void;
}

/** Filters a list by span or log attributes (enduser.id=42, http.route=/cart). The filters stay in the link. */
export function AttributeFilterBar({ filters, onChange }: AttributeFilterBarProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    if (text.trim() === '') return;
    const added = addAttributeFilter(filters, text);
    setError(added.error);
    if (!added.error) {
      onChange(added.filters);
      setText('');
    }
  };

  return (
    <div className="space-y-2">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <div className="relative flex-1">
          <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Attribute filter"
            placeholder="Filter by attribute: enduser.id=42, http.route=/cart"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            className="pl-9"
            aria-invalid={error !== null}
          />
        </div>
        <Button type="submit" variant="outline" disabled={text.trim() === ''}>
          Add filter
        </Button>
      </form>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((filter) => (
            <Badge key={filter} tone="info">
              {filter}
              <button
                type="button"
                aria-label={`Remove filter ${filter}`}
                className="ml-1 hover:text-foreground"
                onClick={() => onChange(removeAttributeFilter(filters, filter))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          <Button variant="ghost" size="sm" onClick={() => onChange([])}>
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
