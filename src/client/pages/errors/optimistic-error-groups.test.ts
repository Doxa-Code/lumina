import { describe, expect, it } from 'vitest';
import { withAssignee, withCountsMoved, withMerged, withoutGroups } from './optimistic-error-groups';

const group = (id: string, eventCount: number, histogram = [0, eventCount]) => ({ id, eventCount, histogram, assigneeId: null as string | null });
const page = { items: [group('a', 1), group('b', 5), group('c', 2)], total: 30, page: 1, pageCount: 2 };

describe('optimistic error groups', () => {
  it('takes groups out of the page and out of the total', () => {
    const next = withoutGroups(page, ['a', 'c']);

    expect(next.items.map((item) => item.id)).toEqual(['b']);
    expect(next.total).toBe(28);
  });

  it('assigns groups of the page', () => {
    const next = withAssignee(page, ['a', 'b'], 'user-1');

    expect(next.items.map((item) => item.assigneeId)).toEqual(['user-1', 'user-1', null]);
  });

  it('merges groups of the page into the target, adding up events and histograms', () => {
    const next = withMerged(page, 'b', ['a', 'b', 'c']);

    expect(next.items).toEqual([{ id: 'b', eventCount: 8, histogram: [0, 8], assigneeId: null }]);
    expect(next.total).toBe(28);
  });

  it('moves group counts between statuses', () => {
    const counts = { active: 10, ignored: 2, resolved: 1 };

    expect(withCountsMoved(counts, 'active', 'resolved', 3)).toEqual({ active: 7, ignored: 2, resolved: 4 });
    expect(withCountsMoved(counts, 'active', null, 2)).toEqual({ active: 8, ignored: 2, resolved: 1 });
  });
});
