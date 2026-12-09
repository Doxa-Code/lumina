import type { AttributeFilter } from '../../../../shared/attribute-filter.js';
import { type Fragment, join, param, sql } from './clickhouse-sql.js';

const NUMBER = /^-?\d+(\.\d+)?$/;

/** The attribute (of the span or log, else of its resource) as text, read from `attribute_values`. */
export const attributeText = (key: string): Fragment => sql`attribute_values[${param.string(key)}]`;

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
