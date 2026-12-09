/**
 * The height of each bar: proportional to its value, the tallest at the full height.
 * Zero gets the smallest height (a dot on the baseline), and no value above zero is drawn smaller than that.
 */
export function barHeights(values: readonly number[], height: number, minHeight: number): number[] {
  const max = Math.max(0, ...values);
  return values.map((value) => (max === 0 || value <= 0 ? minHeight : Math.max(minHeight, Math.round((value / max) * height))));
}
