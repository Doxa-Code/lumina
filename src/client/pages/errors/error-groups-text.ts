export interface Change {
  direction: 'up' | 'down' | 'flat';
  label: string;
}

/** How the errors of the last 24 hours moved from the 24 hours before; null when there is nothing to compare with. */
export function changeOf(change: number | null): Change | null {
  if (change === null) return null;
  return { direction: change > 0 ? 'up' : change < 0 ? 'down' : 'flat', label: `${Math.abs(change)}%` };
}

/** The group the others are merged into: the selected one with the most events. */
export function mergeTargetOf(groups: ReadonlyArray<{ id: string; eventCount: number }>, selected: ReadonlySet<string>): string | null {
  let target: { id: string; eventCount: number } | null = null;
  for (const group of groups) {
    if (selected.has(group.id) && (target === null || group.eventCount > target.eventCount)) target = group;
  }
  return target?.id ?? null;
}
