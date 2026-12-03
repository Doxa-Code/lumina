/** What a form field shows for a value read from a stored JSON config. */
export function fieldTextOf(value: unknown): string {
  if (value === undefined || value === null) return '';
  return typeof value === 'string' ? value : String(value);
}
