export type SelectionState = 'none' | 'some' | 'all';

export function toggleOne(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function selectionStateOf(selected: ReadonlySet<string>, pageIds: readonly string[]): SelectionState {
  const count = pageIds.filter((id) => selected.has(id)).length;
  if (count === 0) return 'none';
  return count === pageIds.length ? 'all' : 'some';
}

/** Selects every group of the page, or none when all of them already were. */
export function toggleAll(selected: ReadonlySet<string>, pageIds: readonly string[]): Set<string> {
  return selectionStateOf(selected, pageIds) === 'all' ? new Set() : new Set(pageIds);
}
