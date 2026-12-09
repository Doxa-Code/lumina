import { describe, expect, it } from 'vitest';
import { selectionStateOf, toggleAll, toggleOne } from './error-selection';

describe('error selection', () => {
  it('adds and removes one group', () => {
    const selected = toggleOne(new Set(), 'a');

    expect([...selected]).toEqual(['a']);
    expect([...toggleOne(selected, 'a')]).toEqual([]);
  });

  it('tells whether none, some or all of the page is selected', () => {
    expect(selectionStateOf(new Set(), ['a', 'b'])).toBe('none');
    expect(selectionStateOf(new Set(['a']), ['a', 'b'])).toBe('some');
    expect(selectionStateOf(new Set(['a', 'b']), ['a', 'b'])).toBe('all');
    expect(selectionStateOf(new Set(), [])).toBe('none');
  });

  it('selects the whole page, or clears it when it was all selected', () => {
    expect([...toggleAll(new Set(['a']), ['a', 'b'])]).toEqual(['a', 'b']);
    expect([...toggleAll(new Set(['a', 'b']), ['a', 'b'])]).toEqual([]);
  });
});
