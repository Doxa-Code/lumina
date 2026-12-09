import { z } from 'zod';
import { ValidationError } from './app-error.js';
import { type Either, left, right } from './either.js';

/**
 * An attribute filter: keeps only the spans or logs whose attributes (or resource attributes) have the key
 * with the value. Written `key=value`, as it travels in the address of a screen, so a link keeps the filter.
 */
export interface AttributeFilter {
  readonly key: string;
  readonly value: string;
}

const KEY_PATTERN = /^[A-Za-z0-9_.\-:/]{1,128}$/;
const VALUE_MAX_LENGTH = 500;

export class InvalidAttributeFilterError extends ValidationError<'ATTRIBUTE_FILTER_INVALID'> {
  constructor(text: string) {
    super('ATTRIBUTE_FILTER_INVALID', 'An attribute filter is written key=value.', { filter: text.slice(0, 80) });
  }
}

export function parseAttributeFilter(text: string): Either<InvalidAttributeFilterError, AttributeFilter> {
  const separator = text.indexOf('=');
  if (separator < 0) return left(new InvalidAttributeFilterError(text));

  const key = text.slice(0, separator).trim();
  const value = text.slice(separator + 1).trim();
  if (!KEY_PATTERN.test(key) || value.length === 0 || value.length > VALUE_MAX_LENGTH) {
    return left(new InvalidAttributeFilterError(text));
  }
  return right({ key, value });
}

export const formatAttributeFilter = (filter: AttributeFilter): string => `${filter.key}=${filter.value}`;

/**
 * The JSON values that match the filter. OpenTelemetry keeps numbers and booleans typed, so `status=500`
 * must find the number 500 as well as the text "500".
 */
export function attributeFilterCandidates(filter: AttributeFilter): Array<string | number | boolean> {
  const { value } = filter;
  if (value === 'true' || value === 'false') return [value, value === 'true'];
  if (/^-?\d+(\.\d+)?$/.test(value) && Number.isFinite(Number(value))) return [value, Number(value)];
  return [value];
}

/** At most this many attribute filters at once. */
export const MAX_ATTRIBUTE_FILTERS = 10;

/** The attribute filters of a list, as the procedures receive them: `key=value` texts. */
export const attributeFiltersSchema = z
  .array(z.string())
  .max(MAX_ATTRIBUTE_FILTERS)
  .default([])
  .transform((texts, context) =>
    texts.flatMap((text) => {
      const parsed = parseAttributeFilter(text);
      if (parsed.ok) return [parsed.value];
      context.addIssue({ code: z.ZodIssueCode.custom, message: parsed.error.message });
      return [];
    }),
  );
