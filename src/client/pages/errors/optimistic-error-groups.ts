import type { ErrorGroupStatus } from '../../../shared/error-groups';

/** What these updates need of a page of error groups; the page the API answers has more, which they keep. */
interface GroupLike {
  id: string;
  eventCount: number;
  histogram: number[];
  assigneeId: string | null;
}
interface PageLike<G extends GroupLike> {
  items: G[];
  total: number;
}

export function withoutGroups<G extends GroupLike, P extends PageLike<G>>(page: P, ids: readonly string[]): P {
  const items = page.items.filter((item) => !ids.includes(item.id));
  return { ...page, items, total: Math.max(0, page.total - (page.items.length - items.length)) };
}

export function withAssignee<G extends GroupLike, P extends PageLike<G>>(page: P, ids: readonly string[], assigneeId: string | null): P {
  return { ...page, items: page.items.map((item) => (ids.includes(item.id) ? { ...item, assigneeId } : item)) };
}

const sum = (a: readonly number[], b: readonly number[]) => a.map((value, index) => value + (b[index] ?? 0));

export function withMerged<G extends GroupLike, P extends PageLike<G>>(page: P, targetId: string, ids: readonly string[]): P {
  const absorbed = page.items.filter((item) => item.id !== targetId && ids.includes(item.id));
  const merged = withoutGroups<G, P>(page, absorbed.map((item) => item.id));
  return {
    ...merged,
    items: merged.items.map((item) =>
      item.id === targetId
        ? {
            ...item,
            eventCount: absorbed.reduce((total, other) => total + other.eventCount, item.eventCount),
            histogram: absorbed.reduce((histogram, other) => sum(histogram, other.histogram), item.histogram),
          }
        : item,
    ),
  };
}

/** Moves groups from one status to another; to null when they leave every status (merged away). */
export function withCountsMoved(
  counts: Record<ErrorGroupStatus, number>,
  from: ErrorGroupStatus,
  to: ErrorGroupStatus | null,
  amount: number,
): Record<ErrorGroupStatus, number> {
  const next = { ...counts, [from]: Math.max(0, counts[from] - amount) };
  if (to !== null) next[to] = counts[to] + amount;
  return next;
}
