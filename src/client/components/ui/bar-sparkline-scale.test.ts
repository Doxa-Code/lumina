import { describe, expect, it } from 'vitest';
import { barHeights } from './bar-sparkline-scale';

describe('bar sparkline scale', () => {
  it('scales each value to the height of the tallest one', () => {
    expect(barHeights([0, 5, 10], 40, 2)).toEqual([2, 20, 40]);
  });

  it('keeps a value above zero visible, never below the smallest height', () => {
    expect(barHeights([1, 1000], 40, 3)).toEqual([3, 40]);
  });

  it('draws only the smallest height when every value is zero', () => {
    expect(barHeights([0, 0], 40, 2)).toEqual([2, 2]);
  });
});
