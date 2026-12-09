import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';
import { type SeverityRange, severityRangeOf } from './severity-level.js';

/** Longer searches would not fit the search bar and would build huge SQL. */
export const LOG_QUERY_MAX_LENGTH = 1000;
/** Each clause is one more condition on every log read. */
export const LOG_QUERY_MAX_CLAUSES = 20;

export type LogQueryInvalidReason =
  | 'too-long'
  | 'too-many-clauses'
  | 'quote-unterminated'
  | 'regex-invalid'
  | 'value-missing'
  | 'number-expected'
  | 'operator-unsupported'
  | 'severity-unknown'
  | 'field-invalid';

export class InvalidLogQueryError extends ValidationError<'LOG_QUERY_INVALID'> {
  constructor(reason: LogQueryInvalidReason, near: string) {
    super('LOG_QUERY_INVALID', `The log search is invalid (${reason}).`, { reason, near: near.slice(0, 80) });
  }
}

/** What a clause reads from a log: one of its own fields or an attribute (of the log or of its resource). */
export type LogField =
  | { kind: 'service' }
  | { kind: 'message' }
  | { kind: 'trace-id' }
  | { kind: 'span-id' }
  | { kind: 'attribute'; key: string };

export type ComparisonOperator = '=' | '!=' | '>' | '>=' | '<' | '<=';

/** One condition of the search. Every clause must hold (AND); `negated` keeps the logs where it does not. */
export type LogQueryClause =
  | { kind: 'text'; text: string; negated: boolean }
  | { kind: 'regex'; pattern: string; negated: boolean }
  | { kind: 'comparison'; field: LogField; operator: ComparisonOperator; value: string; negated: boolean }
  | { kind: 'field-regex'; field: LogField; pattern: string; negated: boolean }
  | { kind: 'exists'; field: LogField; negated: boolean }
  | ({ kind: 'severity'; negated: boolean } & SeverityRange);

const FIELD_NAMES: Readonly<Record<string, LogField | 'severity'>> = {
  service: { kind: 'service' },
  message: { kind: 'message' },
  msg: { kind: 'message' },
  body: { kind: 'message' },
  trace_id: { kind: 'trace-id' },
  traceid: { kind: 'trace-id' },
  trace: { kind: 'trace-id' },
  span_id: { kind: 'span-id' },
  spanid: { kind: 'span-id' },
  span: { kind: 'span-id' },
  level: 'severity',
  severity: 'severity',
};

const KEY_AND_OPERATOR = /^(@?[A-Za-z0-9_][A-Za-z0-9_.-]*)(!=|>=|<=|:|=|>|<)/;
const NUMBER = /^-?\d+(\.\d+)?$/;
const MAX_PATTERN_LENGTH = 200;

type Fail = { fail: InvalidLogQueryError };
const fail = (reason: LogQueryInvalidReason, near: string): Fail => ({ fail: new InvalidLogQueryError(reason, near) });

/**
 * The search over logs, as typed in the search bar: words and "phrases" the message contains, /regular
 * expressions/, and `field<operator>value` on any attribute (`http.status_code>=500`, `user.id:*`), with
 * `-` in front to exclude. Every clause must hold.
 */
export class LogQuery {
  private constructor(
    readonly text: string,
    readonly clauses: readonly LogQueryClause[],
    /** The text each clause was written as, in the same order. */
    readonly sources: readonly string[],
  ) {}

  static empty(): LogQuery {
    return new LogQuery('', [], []);
  }

  /** A field named on its own, as the fields panel asks for its values. */
  static field(name: string): Either<InvalidLogQueryError, LogField | 'severity'> {
    const named = KEY_AND_OPERATOR.exec(`${name.trim()}:`);
    if (!named || named[1].length !== name.trim().length) return left(new InvalidLogQueryError('field-invalid', name));
    return right(fieldNamed(named[1]));
  }

  static parse(input: string): Either<InvalidLogQueryError, LogQuery> {
    const text = input.trim();
    if (text.length > LOG_QUERY_MAX_LENGTH) return left(new InvalidLogQueryError('too-long', text));

    const clauses: LogQueryClause[] = [];
    const sources: string[] = [];
    let position = 0;
    while (position < text.length) {
      if (/\s/.test(text[position])) {
        position += 1;
        continue;
      }
      const read = readClause(text, position);
      if ('fail' in read) return left(read.fail);
      clauses.push(read.clause);
      sources.push(text.slice(position, read.end));
      if (clauses.length > LOG_QUERY_MAX_CLAUSES) return left(new InvalidLogQueryError('too-many-clauses', text));
      position = read.end;
    }
    return right(new LogQuery(text, clauses, sources));
  }
}

type Read<T> = { value: T; end: number } | Fail;

function readClause(text: string, start: number): { clause: LogQueryClause; end: number } | Fail {
  let position = start;
  let negated = false;
  if (text[position] === '-' && position + 1 < text.length && !/\s/.test(text[position + 1])) {
    negated = true;
    position += 1;
  }

  if (text[position] === '"') {
    const phrase = readDelimited(text, position, '"', 'quote-unterminated');
    if ('fail' in phrase) return phrase;
    return { clause: { kind: 'text', text: phrase.value, negated }, end: phrase.end };
  }

  if (text[position] === '/') {
    const pattern = readPattern(text, position);
    if (pattern && 'fail' in pattern) return pattern;
    if (pattern) return { clause: { kind: 'regex', pattern: pattern.value, negated }, end: pattern.end };
  }

  const keyAndOperator = KEY_AND_OPERATOR.exec(text.slice(position));
  if (keyAndOperator) {
    const [matched, key, operator] = keyAndOperator;
    return readComparison(text, position + matched.length, key, operator === ':' ? '=' : (operator as ComparisonOperator), negated);
  }

  const word = readWord(text, position);
  return { clause: { kind: 'text', text: word.value, negated }, end: word.end };
}

function readComparison(
  text: string,
  valueStart: number,
  key: string,
  operator: ComparisonOperator,
  negated: boolean,
): { clause: LogQueryClause; end: number } | Fail {
  const near = text.slice(valueStart - key.length - operator.length, valueStart + 20);
  const field = fieldNamed(key);
  const next = text[valueStart];
  if (next === undefined || /\s/.test(next)) return fail('value-missing', near);

  const pattern = next === '/' ? readPattern(text, valueStart) : null;
  if (pattern) {
    if ('fail' in pattern) return pattern;
    if (operator !== '=' && operator !== '!=') return fail('operator-unsupported', near);
    if (field === 'severity') return fail('operator-unsupported', near);
    return { clause: { kind: 'field-regex', field, pattern: pattern.value, negated: negated !== (operator === '!=') }, end: pattern.end };
  }

  const value = next === '"' ? readDelimited(text, valueStart, '"', 'quote-unterminated') : readWord(text, valueStart);
  if ('fail' in value) return value;

  if (value.value === '*' && next !== '"') {
    if (operator !== '=' && operator !== '!=') return fail('operator-unsupported', near);
    if (field === 'severity') return fail('operator-unsupported', near);
    return { clause: { kind: 'exists', field, negated: negated !== (operator === '!=') }, end: value.end };
  }

  if (field === 'severity') {
    const range = severityRangeOf(value.value, operator);
    if (!range) return fail('severity-unknown', near);
    return { clause: { kind: 'severity', ...range.range, negated: negated !== range.negated }, end: value.end };
  }

  const ordering = operator !== '=' && operator !== '!=';
  if (ordering && field.kind !== 'attribute') return fail('operator-unsupported', near);
  if (ordering && !NUMBER.test(value.value)) return fail('number-expected', near);
  return { clause: { kind: 'comparison', field, operator, value: value.value, negated }, end: value.end };
}

/** The field a name stands for: a log field, the level, or an attribute (`@key` is always an attribute). */
export function fieldNamed(key: string): LogField | 'severity' {
  if (key.startsWith('@')) return { kind: 'attribute', key: key.slice(1) };
  return FIELD_NAMES[key.toLowerCase()] ?? { kind: 'attribute', key };
}

function readWord(text: string, start: number): { value: string; end: number } {
  let end = start;
  while (end < text.length && !/\s/.test(text[end])) end += 1;
  return { value: text.slice(start, end), end };
}

/** Text between two delimiters; a backslash escapes the delimiter and is dropped. */
function readDelimited(text: string, start: number, delimiter: string, unterminated: LogQueryInvalidReason): Read<string> {
  let value = '';
  for (let position = start + 1; position < text.length; position += 1) {
    const character = text[position];
    if (character === '\\' && text[position + 1] === delimiter) {
      value += delimiter;
      position += 1;
    } else if (character === delimiter) {
      return { value, end: position + 1 };
    } else {
      value += character;
    }
  }
  return fail(unterminated, text.slice(start, start + 40));
}

/**
 * A /regular expression/, kept as written (escapes included), that must compile. It ends at a slash followed
 * by a space or the end of the search; without one it is not a regular expression (null), so `/checkout` is text.
 */
function readPattern(text: string, start: number): Read<string> | null {
  for (let position = start + 1; position < text.length; position += 1) {
    if (text[position] === '\\') {
      position += 1;
    } else if (text[position] === '/' && (position + 1 === text.length || /\s/.test(text[position + 1]))) {
      const pattern = text.slice(start + 1, position);
      if (pattern.length === 0) return null;
      if (pattern.length > MAX_PATTERN_LENGTH || !compiles(pattern)) return fail('regex-invalid', text.slice(start, position + 1));
      return { value: pattern, end: position + 1 };
    }
  }
  return null;
}

function compiles(pattern: string): boolean {
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}
