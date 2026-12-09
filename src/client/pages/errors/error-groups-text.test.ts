import { describe, expect, it } from 'vitest';
import { changeOf, mergeTargetOf } from './error-groups-text';

describe('the change of errors', () => {
  it('reads a rise as up and a fall as down, without the sign', () => {
    expect(changeOf(11)).toEqual({ direction: 'up', label: '11%' });
    expect(changeOf(-40)).toEqual({ direction: 'down', label: '40%' });
    expect(changeOf(0)).toEqual({ direction: 'flat', label: '0%' });
  });

  it('has nothing to show without errors the day before', () => {
    expect(changeOf(null)).toBeNull();
  });
});

describe('the target of a merge', () => {
  it('is the selected group with the most events, the first one on a tie', () => {
    const groups = [
      { id: 'a', eventCount: 3 },
      { id: 'b', eventCount: 9 },
      { id: 'c', eventCount: 9 },
    ];

    expect(mergeTargetOf(groups, new Set(['a', 'b', 'c']))).toBe('b');
    expect(mergeTargetOf(groups, new Set(['a']))).toBe('a');
    expect(mergeTargetOf(groups, new Set())).toBeNull();
  });
});
