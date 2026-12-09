import { useState } from 'react';
import { HelpCircle, Search } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

const EXAMPLES: ReadonlyArray<{ clause: string; meaning: string }> = [
  { clause: 'payment declined', meaning: 'Message or attributes contain both words' },
  { clause: '"card declined"', meaning: 'Contains the exact phrase' },
  { clause: '/timeout after \\d+ms/', meaning: 'Message matches a regular expression' },
  { clause: 'level>=warn', meaning: 'Warnings, errors and fatals (trace, debug, info, warn, error, fatal)' },
  { clause: 'service:checkout', meaning: 'Logs of one service' },
  { clause: 'http.status_code>=500', meaning: 'Any attribute, compared as a number' },
  { clause: 'order.id:7', meaning: 'Nested fields of structured (JSON) logs by path' },
  { clause: 'user.email:/@acme\\.com$/', meaning: 'An attribute against a regular expression' },
  { clause: 'user.id:*', meaning: 'The attribute exists' },
  { clause: '-healthcheck', meaning: 'Excludes what the clause finds' },
  { clause: 'trace_id:4bf92f35...', meaning: 'Logs of one trace (span_id too)' },
  { clause: '@service:billing', meaning: '@ always reads an attribute, even named like a log field' },
];

interface LogSearchBarProps {
  query: string;
  onSearch: (query: string) => void;
  error: string | null;
}

/** The search bar of the logs page. The search runs on Enter, so a half-typed clause never reaches the server. */
export function LogSearchBar({ query, onSearch, error }: LogSearchBarProps) {
  return <SearchForm key={query} query={query} onSearch={onSearch} error={error} />;
}

function SearchForm({ query, onSearch, error }: LogSearchBarProps) {
  const [text, setText] = useState(query);

  return (
    <div className="space-y-1">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(text.trim());
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search logs"
            placeholder="Search logs: payment level>=warn http.status_code>=500 -healthcheck"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="pl-9 font-mono"
            aria-invalid={error !== null}
            spellCheck={false}
          />
        </div>
        <Button type="submit">Search</Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" aria-label="Search syntax">
              <HelpCircle className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[28rem]">
            <h4 className="mb-2 font-medium">Search syntax</h4>
            <p className="mb-3 text-xs text-muted-foreground">Every clause must match. Click a field value or an attribute of a log to add it.</p>
            <dl className="space-y-1.5 text-xs">
              {EXAMPLES.map((example) => (
                <div key={example.clause} className="grid grid-cols-[11rem_1fr] gap-2">
                  <dt className="font-mono text-primary">{example.clause}</dt>
                  <dd className="text-muted-foreground">{example.meaning}</dd>
                </div>
              ))}
            </dl>
          </PopoverContent>
        </Popover>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
