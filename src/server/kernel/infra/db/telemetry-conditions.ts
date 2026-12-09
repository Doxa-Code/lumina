import type { AttributeFilter } from '../../../../shared/attribute-filter.js';
import { type Fragment, join, param, raw, sql } from './clickhouse-sql.js';

const NUMBER = /^-?\d+(\.\d+)?$/;

/** The attribute (of the span or log, else of its resource) as text, read from `attribute_values`. */
export const attributeText = (key: string): Fragment => sql`attribute_values[${param.string(key)}]`;

/** The attribute, or NULL when neither the event nor its resource has it (the map alone gives ''). */
export const attributeOrNull = (key: string): Fragment =>
  sql`if(mapContains(attribute_values, ${param.string(key)}), attribute_values[${param.string(key)}], NULL)`;

/**
 * The value of a key of a JSON object as text, or NULL when the key is missing or null: text comes unquoted,
 * numbers and booleans as written. The key is a constant of the code, taken whole (`exception.message`).
 */
export function jsonText(json: Fragment, key: string): Fragment {
  const name = raw(`'${key.replace(/[\\']/g, (character) => `\\${character}`)}'`);
  return sql`multiIf(JSONType(${json}, ${name}) = 'Null', NULL, JSONType(${json}, ${name}) = 'String', JSONExtractString(${json}, ${name}), JSONExtractRaw(${json}, ${name}))`;
}

/** The attributes of the first `exception` event of a span ('' when it has none). */
export const EXCEPTION_EVENT_ATTRIBUTES = raw(
  "JSONExtractRaw(arrayFirst(event -> JSONExtractString(event, 'name') = 'exception', JSONExtractArrayRaw(events)), 'attributes')",
);

/**
 * The attribute has the value. Values are kept as text, so `status=500` finds the number 500 as well as the
 * text "500"; a number written another way (`1.50`) is also compared as a number.
 */
export function attributeEquals(key: string, value: string): Fragment {
  const text = sql`${attributeText(key)} = ${param.string(value)}`;
  if (!NUMBER.test(value) || !Number.isFinite(Number(value))) return sql`(${text})`;
  return sql`(${text} OR toFloat64OrNull(${attributeText(key)}) = ${param.float(Number(value))})`;
}

/** Every filter must match (AND); no filter gives no condition. */
export function hasAllAttributes(filters: readonly AttributeFilter[]): Fragment | undefined {
  if (filters.length === 0) return undefined;
  return sql`(${join(filters.map((filter) => attributeEquals(filter.key, filter.value)), ' AND ')})`;
}

/** Any of the keys has the value (OR): how an end user or a browser session is found. */
export function hasAnyAttribute(keys: readonly string[], value: string): Fragment {
  return sql`(${join(keys.map((key) => attributeEquals(key, value)), ' OR ')})`;
}

/** Every condition given, joined by AND; the undefined ones are left out. */
export function allOf(conditions: ReadonlyArray<Fragment | undefined>): Fragment {
  const present = conditions.filter((condition): condition is Fragment => condition !== undefined);
  return present.length === 0 ? sql`1` : join(present, ' AND ');
}

/** Text for ILIKE, with its wildcards escaped, so `100%` looks for a percent sign. */
export const containing = (text: string): string => `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
