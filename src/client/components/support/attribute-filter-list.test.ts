import { describe, expect, it } from 'vitest';
import { addAttributeFilter, removeAttributeFilter } from './attribute-filter-list';

describe('addAttributeFilter', () => {
  it('adds the filter written key=value, normalized', () => {
    expect(addAttributeFilter([], ' enduser.id = 42 ')).toEqual({ filters: ['enduser.id=42'], error: null });
  });

  it('does not repeat a filter already applied', () => {
    expect(addAttributeFilter(['enduser.id=42'], 'enduser.id=42')).toEqual({ filters: ['enduser.id=42'], error: null });
  });

  it('tells how to write a filter that is not key=value', () => {
    const added = addAttributeFilter([], 'enduser.id');

    expect(added.filters).toEqual([]);
    expect(added.error).toBe('Write an attribute filter as key=value, for example enduser.id=42.');
  });

  it('stops at 10 filters', () => {
    const ten = Array.from({ length: 10 }, (_, index) => `k${index}=v`);

    expect(addAttributeFilter(ten, 'k10=v').error).toBe('Use at most 10 attribute filters.');
  });
});

describe('removeAttributeFilter', () => {
  it('takes one filter away', () => {
    expect(removeAttributeFilter(['a=1', 'b=2'], 'a=1')).toEqual(['b=2']);
  });
});
