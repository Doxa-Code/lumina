import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';
import { type LogDropRuleKind, NODE_ATTRIBUTE_KEYS } from '../../../../shared/log-drop-rules.js';
import type { LogRecord } from './log-record.js';

const MAX_VALUE_LENGTH = 255;
const FIELD_KEY = /^[A-Za-z0-9_][A-Za-z0-9_.:/-]*$/;

export class InvalidLogDropRuleError extends ValidationError<'LOG_DROP_RULE_INVALID'> {
  constructor(kind: LogDropRuleKind) {
    super('LOG_DROP_RULE_INVALID', 'A log drop rule needs a value of up to 255 characters; a field is an attribute key.', { kind });
  }
}

export interface LogDropRuleProps {
  id: string;
  projectId: string;
  kind: LogDropRuleKind;
  value: string;
  createdAt: Date;
}

/** A rule the ingestion applies before storing a log: drop the logs of a service or node, or remove a field. */
export class LogDropRule {
  private constructor(private readonly props: LogDropRuleProps) {}

  static create(props: LogDropRuleProps): Either<InvalidLogDropRuleError, LogDropRule> {
    const value = props.value.trim();
    if (value.length === 0 || value.length > MAX_VALUE_LENGTH) return left(new InvalidLogDropRuleError(props.kind));
    if (props.kind === 'field' && !FIELD_KEY.test(value)) return left(new InvalidLogDropRuleError(props.kind));
    return right(new LogDropRule({ ...props, value }));
  }

  static reconstitute(props: LogDropRuleProps): LogDropRule {
    return new LogDropRule({ ...props });
  }

  get id() { return this.props.id; }
  get projectId() { return this.props.projectId; }
  get kind() { return this.props.kind; }
  get value() { return this.props.value; }
  get createdAt() { return this.props.createdAt; }

  sameAs(other: LogDropRule): boolean {
    return this.kind === other.kind && this.value === other.value;
  }

  /** Whether the whole log goes away (service and node rules). */
  drops(record: LogRecord): boolean {
    if (this.kind === 'service') return record.serviceName === this.value;
    if (this.kind === 'node') return NODE_ATTRIBUTE_KEYS.some((key) => record.resourceAttributes[key] === this.value);
    return false;
  }
}

/** The log the ingestion stores after the rules, or null when a rule drops it. */
export function applyDropRules(record: LogRecord, rules: readonly LogDropRule[]): LogRecord | null {
  if (rules.some((rule) => rule.drops(record))) return null;
  const removed = new Set(rules.filter((rule) => rule.kind === 'field').map((rule) => rule.value));
  if (removed.size === 0) return record;
  const without = (attributes: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(attributes).filter(([key]) => !removed.has(key)));
  return { ...record, attributes: without(record.attributes), resourceAttributes: without(record.resourceAttributes) };
}
