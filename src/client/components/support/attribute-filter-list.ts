import { formatAttributeFilter, MAX_ATTRIBUTE_FILTERS, parseAttributeFilter } from '../../../shared/attribute-filter';
import { ERROR_MESSAGES } from '../../lib/error-messages';

/** Adds one `key=value` typed by the user to the filters in the address, or says why it was not added. */
export function addAttributeFilter(filters: readonly string[], text: string): { filters: string[]; error: string | null } {
  const parsed = parseAttributeFilter(text);
  if (!parsed.ok) return { filters: [...filters], error: ERROR_MESSAGES.ATTRIBUTE_FILTER_INVALID };
  const filter = formatAttributeFilter(parsed.value);
  if (filters.includes(filter)) return { filters: [...filters], error: null };
  if (filters.length >= MAX_ATTRIBUTE_FILTERS) {
    return { filters: [...filters], error: `Use at most ${MAX_ATTRIBUTE_FILTERS} attribute filters.` };
  }
  return { filters: [...filters, filter], error: null };
}

export const removeAttributeFilter = (filters: readonly string[], filter: string): string[] => filters.filter((applied) => applied !== filter);
