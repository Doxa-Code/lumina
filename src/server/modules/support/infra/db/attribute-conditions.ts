import { type AnyColumn, type SQL, and, or, sql } from 'drizzle-orm';
import { type AttributeFilter, attributeFilterCandidates } from '../../../../../shared/attribute-filter.js';

/**
 * SQL conditions over the jsonb attributes of spans and logs. They use containment (@>), which the GIN
 * indexes `*_attributes_idx` answer, and look in the attributes and in the resource attributes.
 */
export function hasAttribute(columns: readonly AnyColumn[], filter: AttributeFilter): SQL {
  const matches = attributeFilterCandidates(filter).flatMap((candidate) =>
    columns.map((column) => sql`${column} @> ${JSON.stringify({ [filter.key]: candidate })}::jsonb`),
  );
  return or(...matches) as SQL;
}

/** Every filter must match (AND); no filter gives no condition. */
export function hasAllAttributes(columns: readonly AnyColumn[], filters: readonly AttributeFilter[]): SQL | undefined {
  if (filters.length === 0) return undefined;
  return and(...filters.map((filter) => hasAttribute(columns, filter)));
}

/** Any of the keys has the value (OR): how an end user or a browser session is found. */
export function hasAnyAttribute(columns: readonly AnyColumn[], keys: readonly string[], value: string): SQL {
  return or(...keys.map((key) => hasAttribute(columns, { key, value }))) as SQL;
}

/** Text for ILIKE, with its wildcards escaped, so `100%` looks for a percent sign. */
export const containing = (text: string): string => `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
