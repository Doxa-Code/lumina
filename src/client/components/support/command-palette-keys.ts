import type { SearchHit } from '../../lib/search-hit-link';

/** Moves the highlighted result, wrapping around the list. */
export function moveSelection(index: number, delta: number, count: number): number {
  if (count === 0) return 0;
  return (index + delta + count) % count;
}

export const isPaletteShortcut = (event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey'>) =>
  event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);

export const SEARCH_HIT_LABELS: Record<SearchHit['type'], string> = {
  trace: 'Trace',
  'end-user': 'End user',
  'browser-session': 'Browser session',
  'error-group': 'Error',
  service: 'Service',
  request: 'Request',
  log: 'Log',
};
