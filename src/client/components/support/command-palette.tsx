import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { searchHitLink, type SearchHit } from '../../lib/search-hit-link';
import { errorMessageOf } from '../../lib/error-messages';
import { timeAgo, cn } from '../../lib/utils';
import { useDebouncedValue } from '../../hooks/use-debounced-value';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { isPaletteShortcut, moveSelection, SEARCH_HIT_LABELS } from './command-palette-keys';

const MIN_TERM_LENGTH = 2;

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Opens the global search with Cmd+K (Ctrl+K) from anywhere in the app. */
export function useCommandPaletteShortcut(onOpen: () => void) {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (!isPaletteShortcut(event)) return;
      event.preventDefault();
      onOpen();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [onOpen]);
}

/** One box for a trace id, a span id, an end user's email or any text. */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { currentProject } = useProjectStore();
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState(0);
  const debouncedTerm = useDebouncedValue(term.trim(), 250);

  const search = trpc.support.search.useQuery(
    { term: debouncedTerm },
    { enabled: open && !!currentProject && debouncedTerm.length >= MIN_TERM_LENGTH },
  );
  const hits = debouncedTerm.length >= MIN_TERM_LENGTH ? (search.data?.hits ?? []) : [];

  const openHit = (hit: SearchHit) => {
    onOpenChange(false);
    setTerm('');
    navigate(searchHitLink(hit));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 p-0">
        <DialogTitle className="sr-only">Search Tracklime</DialogTitle>
        <DialogDescription className="sr-only">Find a trace, an end user, an error, a service, a request or a log.</DialogDescription>
        <div className="relative border-b p-3">
          <Search className="absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            aria-label="Search"
            placeholder="Trace id, span id, end user email or any text"
            value={term}
            className="pl-9"
            onChange={(event) => {
              setTerm(event.target.value);
              setSelected(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setSelected((index) => moveSelection(index, event.key === 'ArrowDown' ? 1 : -1, hits.length));
              } else if (event.key === 'Enter' && hits[selected]) {
                event.preventDefault();
                openHit(hits[selected]);
              }
            }}
          />
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {debouncedTerm.length < MIN_TERM_LENGTH ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              Paste a trace id or the email of an end user from a ticket, or type an error message.
            </p>
          ) : search.error ? (
            <p className="px-4 py-6 text-sm text-destructive">{errorMessageOf(search.error)}</p>
          ) : search.isFetching && hits.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Searching…</p>
          ) : hits.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nothing found for “{debouncedTerm}” in the last 7 days.</p>
          ) : (
            <ul role="listbox" aria-label="Results">
              {hits.map((hit, index) => (
                <li key={`${hit.type}-${hit.id}`} role="option" aria-selected={index === selected}>
                  <button
                    type="button"
                    className={cn('flex w-full items-center gap-3 px-4 py-2 text-left', index === selected ? 'bg-accent' : 'hover:bg-muted/50')}
                    onMouseEnter={() => setSelected(index)}
                    onClick={() => openHit(hit)}
                  >
                    <Badge className="w-28 shrink-0 justify-center">{SEARCH_HIT_LABELS[hit.type]}</Badge>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{hit.title}</span>
                      {hit.detail && <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>}
                    </span>
                    {hit.at && <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(hit.at)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
