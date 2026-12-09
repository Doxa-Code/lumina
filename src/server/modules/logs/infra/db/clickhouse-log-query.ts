import { type Fragment, join, param, raw, sql } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { attributeEquals, attributeText, containing } from '../../../../kernel/infra/db/telemetry-conditions.js';
import type { LogField, LogQuery, LogQueryClause } from '../../domain/log-query.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';

/** A case-insensitive regular expression (RE2, the dialect of ClickHouse). */
const matches = (text: Fragment, pattern: string) => sql`match(${text}, ${param.string(`(?i)${pattern}`)})`;

/** The attribute is there: under its key, or as an object whose fields are under `key.`. */
const attributeExists = (key: string) =>
  sql`(mapContains(attribute_values, ${param.string(key)}) OR arrayExists(path -> startsWith(path, ${param.string(`${key}.`)}), mapKeys(attribute_values)))`;

/** The text a field holds ('' when the log has none). */
function fieldText(field: LogField): Fragment {
  switch (field.kind) {
    case 'service':
      return raw('service_name');
    case 'message':
      return raw('body');
    case 'trace-id':
      return raw('trace_id');
    case 'span-id':
      return raw('span_id');
    case 'attribute':
      return attributeText(field.key);
  }
}

function equalsCondition(field: LogField, value: string): Fragment {
  switch (field.kind) {
    case 'service':
      return sql`service_name = ${param.string(value)}`;
    case 'message':
      return sql`body ILIKE ${param.string(containing(value))}`;
    case 'trace-id':
      return sql`trace_id = ${param.string(value.toLowerCase())}`;
    case 'span-id':
      return sql`span_id = ${param.string(value.toLowerCase())}`;
    case 'attribute':
      return attributeEquals(field.key, value);
  }
}

function existsCondition(field: LogField): Fragment {
  switch (field.kind) {
    case 'service':
      return raw('1');
    case 'attribute':
      return attributeExists(field.key);
    default:
      return sql`${fieldText(field)} != ''`;
  }
}

const COMPARISONS = { '>': '>', '>=': '>=', '<': '<', '<=': '<=' } as const;

function positive(clause: LogQueryClause): Fragment {
  switch (clause.kind) {
    case 'text': {
      const pattern = param.string(containing(clause.text));
      return sql`(body ILIKE ${pattern} OR attributes ILIKE ${pattern})`;
    }
    case 'regex':
      return matches(raw('body'), clause.pattern);
    case 'severity':
      return sql`severity_number BETWEEN ${param.int(clause.min)} AND ${param.int(clause.max)}`;
    case 'exists':
      return existsCondition(clause.field);
    case 'field-regex': {
      const regex = matches(fieldText(clause.field), clause.pattern);
      return clause.field.kind === 'attribute' ? sql`(${attributeExists(clause.field.key)} AND ${regex})` : regex;
    }
    case 'comparison': {
      if (clause.operator === '=') return equalsCondition(clause.field, clause.value);
      if (clause.operator === '!=') return sql`NOT (${equalsCondition(clause.field, clause.value)})`;
      // Ordering only reaches attributes (the domain refuses it elsewhere); text that is not a number never matches.
      return sql`toFloat64OrNull(${fieldText(clause.field)}) ${raw(COMPARISONS[clause.operator])} ${param.float(Number(clause.value))}`;
    }
  }
}

/** One clause as a condition; a negated clause keeps the logs where it does not hold, missing values included. */
export function clauseCondition(clause: LogQueryClause): Fragment {
  const condition = positive(clause);
  return clause.negated ? sql`NOT ifNull((${condition}), 0)` : condition;
}

/** The logs of the project inside the period that match every clause of the query. */
export function logConditions(projectId: string, query: LogQuery, period: LogSearchPeriod): Fragment {
  return join(
    [
      sql`project_id = ${param.uuid(projectId)}`,
      sql`timestamp >= ${param.time(period.from)}`,
      sql`timestamp <= ${param.time(period.to)}`,
      ...query.clauses.map(clauseCondition),
    ],
    ' AND ',
  );
}

/** The text a facet groups by: a log field, the level name, or an attribute ('' when the log has none). */
export function facetText(field: LogField | 'severity'): Fragment {
  if (field === 'severity') {
    return raw(
      "multiIf(severity_number >= 21, 'fatal', severity_number >= 17, 'error', severity_number >= 13, 'warn', severity_number >= 9, 'info', severity_number >= 5, 'debug', 'trace')",
    );
  }
  return fieldText(field);
}
