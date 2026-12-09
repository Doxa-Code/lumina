import { type SQL, and, eq, gte, lte, or, sql } from 'drizzle-orm';
import { logs } from '../../../../../infrastructure/database/schema/telemetry.js';
import type { LogField, LogQuery, LogQueryClause } from '../../domain/log-query.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';

const NUMBER_TEXT = '^-?[0-9]+(\\.[0-9]+)?$';

/** The severity number of a log, stored as text. */
export const severityNumberOf = sql<number>`CAST(${logs.severityNumber} AS INTEGER)`;

/** Text for ILIKE, with its wildcards escaped, so `100%` looks for a percent sign. */
const containing = (text: string): string => `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;

/** `{a,b}`: the path of `a.b` as a Postgres text array (keys never carry quotes, commas or braces). */
const pathOf = (key: string) => sql`${`{${key.split('.').join(',')}}`}::text[]`;

/** `a.b` becomes `{"a":{"b":value}}`: containment that the GIN indexes on the attributes answer. */
function nested(key: string, value: unknown): Record<string, unknown> {
  return key
    .split('.')
    .reverse()
    .reduce<unknown>((inner, part) => ({ [part]: inner }), value) as Record<string, unknown>;
}

/** Number and boolean attributes keep their type in OpenTelemetry: `status=500` also finds the number 500. */
function candidatesOf(value: string): unknown[] {
  if (value === 'true' || value === 'false') return [value, value === 'true'];
  if (new RegExp(NUMBER_TEXT).test(value) && Number.isFinite(Number(value))) return [value, Number(value)];
  return [value];
}

/** The attribute as text: the key as written (`http.route`) or as a path into nested objects (`order.id`). */
function attributeText(key: string): SQL<string | null> {
  const columns = [logs.attributes, logs.resourceAttributes];
  const reads = columns.flatMap((column) => (key.includes('.') ? [sql`${column} ->> ${key}`, sql`${column} #>> ${pathOf(key)}`] : [sql`${column} ->> ${key}`]));
  return sql<string | null>`coalesce(${sql.join(reads, sql`, `)})`;
}

function attributeEquals(key: string, value: string): SQL {
  const objects = candidatesOf(value).flatMap((candidate) => (key.includes('.') ? [{ [key]: candidate }, nested(key, candidate)] : [{ [key]: candidate }]));
  const matches = objects.flatMap((object) =>
    [logs.attributes, logs.resourceAttributes].map((column) => sql`${column} @> ${JSON.stringify(object)}::jsonb`),
  );
  return or(...matches) as SQL;
}

/** The text a field holds, for regular expressions. */
function fieldText(field: LogField): SQL {
  switch (field.kind) {
    case 'service':
      return sql`${logs.serviceName}`;
    case 'message':
      return sql`${logs.body}`;
    case 'trace-id':
      return sql`${logs.traceId}`;
    case 'span-id':
      return sql`${logs.spanId}`;
    case 'attribute':
      return attributeText(field.key);
  }
}

function equalsCondition(field: LogField, value: string): SQL {
  switch (field.kind) {
    case 'service':
      return eq(logs.serviceName, value);
    case 'message':
      return sql`${logs.body} ILIKE ${containing(value)}`;
    case 'trace-id':
      return eq(logs.traceId, value.toLowerCase());
    case 'span-id':
      return eq(logs.spanId, value.toLowerCase());
    case 'attribute':
      return attributeEquals(field.key, value);
  }
}

function existsCondition(field: LogField): SQL {
  switch (field.kind) {
    case 'service':
      return sql`true`;
    case 'message':
      return sql`coalesce(${logs.body}, '') <> ''`;
    case 'trace-id':
      return sql`coalesce(${logs.traceId}, '') <> ''`;
    case 'span-id':
      return sql`coalesce(${logs.spanId}, '') <> ''`;
    case 'attribute':
      return sql`${attributeText(field.key)} IS NOT NULL`;
  }
}

function positive(clause: LogQueryClause): SQL {
  switch (clause.kind) {
    case 'text': {
      const pattern = containing(clause.text);
      return sql`(${logs.body} ILIKE ${pattern} OR ${logs.attributes}::text ILIKE ${pattern})`;
    }
    case 'regex':
      return sql`${logs.body} ~* ${clause.pattern}`;
    case 'severity':
      return sql`${severityNumberOf} BETWEEN ${clause.min} AND ${clause.max}`;
    case 'exists':
      return existsCondition(clause.field);
    case 'field-regex':
      return sql`${fieldText(clause.field)} ~* ${clause.pattern}`;
    case 'comparison': {
      if (clause.operator === '=') return equalsCondition(clause.field, clause.value);
      if (clause.operator === '!=') return sql`NOT coalesce(${equalsCondition(clause.field, clause.value)}, false)`;
      // Ordering only reaches attributes (the domain refuses it elsewhere); text that is not a number never matches.
      const text = fieldText(clause.field);
      const number = sql`CASE WHEN ${text} ~ ${NUMBER_TEXT} THEN (${text})::numeric END`;
      return sql`${number} ${sql.raw(clause.operator)} ${Number(clause.value)}`;
    }
  }
}

/** One clause as a condition; a negated clause keeps the logs where it does not hold, missing values included. */
export function clauseCondition(clause: LogQueryClause): SQL {
  const condition = positive(clause);
  return clause.negated ? sql`NOT coalesce((${condition}), false)` : condition;
}

/** The logs of the project inside the period that match every clause of the query. */
export function logConditions(projectId: string, query: LogQuery, period: LogSearchPeriod): SQL {
  return and(
    eq(logs.projectId, projectId),
    gte(logs.timestamp, period.from),
    lte(logs.timestamp, period.to),
    ...query.clauses.map(clauseCondition),
  ) as SQL;
}

/** The text a facet groups by: a log field, the level name, or an attribute. */
export function facetText(field: LogField | 'severity'): SQL<string | null> {
  if (field === 'severity') {
    return sql<string | null>`CASE
      WHEN ${severityNumberOf} >= 21 THEN 'fatal'
      WHEN ${severityNumberOf} >= 17 THEN 'error'
      WHEN ${severityNumberOf} >= 13 THEN 'warn'
      WHEN ${severityNumberOf} >= 9 THEN 'info'
      WHEN ${severityNumberOf} >= 5 THEN 'debug'
      ELSE 'trace' END`;
  }
  return fieldText(field) as SQL<string | null>;
}
