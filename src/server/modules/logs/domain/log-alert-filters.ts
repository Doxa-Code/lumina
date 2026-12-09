import type { FilterOperator, QueryFilter } from '../../../../shared/alert-definition.js';
import type { ComparisonOperator, LogField, LogQuery, LogQueryClause } from './log-query.js';
import { MAX_SEVERITY, MIN_SEVERITY } from './severity-level.js';

/** The comparison that keeps what the excluded one drops. */
const INVERSE: Readonly<Record<ComparisonOperator, ComparisonOperator>> = {
  '=': '!=',
  '!=': '=',
  '>': '<=',
  '>=': '<',
  '<': '>=',
  '<=': '>',
};

const ALERT_FIELD: Readonly<Record<Exclude<LogField['kind'], 'attribute' | 'span-id'>, string>> = {
  service: 'serviceName',
  message: 'body',
  'trace-id': 'traceId',
};

function translated(clause: LogQueryClause): QueryFilter[] | null {
  switch (clause.kind) {
    case 'text':
      return [{ field: 'body', operator: clause.negated ? 'not_contains' : 'contains', value: clause.text }];
    case 'severity': {
      if (clause.negated) return null;
      const filters: QueryFilter[] = [];
      if (clause.min > MIN_SEVERITY) filters.push({ field: 'severityNumber', operator: '>=', value: String(clause.min) });
      if (clause.max < MAX_SEVERITY) filters.push({ field: 'severityNumber', operator: '<=', value: String(clause.max) });
      return filters;
    }
    case 'comparison': {
      const { field } = clause;
      if (field.kind === 'span-id') return null;
      const operator = clause.negated ? INVERSE[clause.operator] : clause.operator;
      if (field.kind === 'message') {
        const contains = operator === '=';
        return [{ field: 'body', operator: (contains ? 'contains' : 'not_contains') as FilterOperator, value: clause.value }];
      }
      const name = field.kind === 'attribute' ? `@${field.key}` : ALERT_FIELD[field.kind];
      return [{ field: name, operator, value: clause.value }];
    }
    default:
      // Regular expressions and "field exists" have no alert filter.
      return null;
  }
}

/**
 * The filters of a logs alert that counts what the search finds. A clause an alert cannot express (a regular
 * expression, a field that exists, an excluded level, a span id) is left out and named in `untranslated`.
 */
export function alertFiltersOf(query: LogQuery): { filters: QueryFilter[]; untranslated: string[] } {
  const filters: QueryFilter[] = [];
  const untranslated: string[] = [];
  query.clauses.forEach((clause, index) => {
    const result = translated(clause);
    if (result) filters.push(...result);
    else untranslated.push(query.sources[index]);
  });
  return { filters, untranslated };
}
