/** A run of OpenTelemetry severity numbers, both ends included. Empty when min > max. */
export interface SeverityRange {
  min: number;
  max: number;
}

export const MIN_SEVERITY = 1;
export const MAX_SEVERITY = 24;

/** The OpenTelemetry levels: each one owns four severity numbers (ERROR is 17 to 20). */
const LEVELS: Readonly<Record<string, SeverityRange>> = {
  trace: { min: 1, max: 4 },
  debug: { min: 5, max: 8 },
  info: { min: 9, max: 12 },
  warn: { min: 13, max: 16 },
  warning: { min: 13, max: 16 },
  error: { min: 17, max: 20 },
  fatal: { min: 21, max: 24 },
};

/** The numbers a level name or a severity number stands for. */
function rangeOfValue(value: string): SeverityRange | null {
  const level = LEVELS[value.toLowerCase()];
  if (level) return level;
  if (!/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= MIN_SEVERITY && number <= MAX_SEVERITY ? { min: number, max: number } : null;
}

/**
 * The severity numbers a comparison keeps: `level>=warn` keeps 13 to 24, `level<warn` 1 to 12.
 * `!=` keeps the range of the value, negated.
 */
export function severityRangeOf(value: string, operator: '=' | '!=' | '>' | '>=' | '<' | '<='): { range: SeverityRange; negated: boolean } | null {
  const of = rangeOfValue(value);
  if (!of) return null;
  switch (operator) {
    case '=':
      return { range: of, negated: false };
    case '!=':
      return { range: of, negated: true };
    case '>':
      return { range: { min: of.max + 1, max: MAX_SEVERITY }, negated: false };
    case '>=':
      return { range: { min: of.min, max: MAX_SEVERITY }, negated: false };
    case '<':
      return { range: { min: MIN_SEVERITY, max: of.min - 1 }, negated: false };
    case '<=':
      return { range: { min: MIN_SEVERITY, max: of.max }, negated: false };
  }
}
