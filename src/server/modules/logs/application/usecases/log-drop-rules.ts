import { ConflictError, BusinessRuleError, NotFoundError } from '../../../../../shared/app-error.js';
import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { LogDropRuleKind } from '../../../../../shared/log-drop-rules.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { type InvalidLogDropRuleError, LogDropRule } from '../../domain/log-drop-rule.js';
import type { LogDropRuleView } from '../dto/log-search-dto.js';
import type { LogDropRuleRepository } from './log-drop-rule-repository.js';

/** Every rule is applied to every log the project sends. */
export const MAX_LOG_DROP_RULES = 50;

export class DuplicateLogDropRuleError extends ConflictError<'LOG_DROP_RULE_DUPLICATE'> {
  constructor() {
    super('LOG_DROP_RULE_DUPLICATE', 'The project already has a log drop rule of this kind and value.');
  }
}

export class LogDropRulesLimitError extends BusinessRuleError<'LOG_DROP_RULES_LIMIT'> {
  constructor() {
    super('LOG_DROP_RULES_LIMIT', `A project has at most ${MAX_LOG_DROP_RULES} log drop rules.`, { max: MAX_LOG_DROP_RULES });
  }
}

export class LogDropRuleNotFoundError extends NotFoundError<'LOG_DROP_RULE_NOT_FOUND'> {
  constructor() {
    super('LOG_DROP_RULE_NOT_FOUND', 'The project has no log drop rule with this id.');
  }
}

const viewOf = (rule: LogDropRule): LogDropRuleView => ({ id: rule.id, kind: rule.kind, value: rule.value, createdAt: rule.createdAt });

export class ListLogDropRules {
  constructor(private readonly rules: LogDropRuleRepository) {}

  async execute(input: { projectId: string }): Promise<LogDropRuleView[]> {
    return (await this.rules.listFor(input.projectId)).map(viewOf);
  }
}

export class AddLogDropRule {
  constructor(
    private readonly rules: LogDropRuleRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    projectId: string;
    kind: LogDropRuleKind;
    value: string;
  }): Promise<Either<InvalidLogDropRuleError | DuplicateLogDropRuleError | LogDropRulesLimitError, LogDropRuleView>> {
    const rule = LogDropRule.create({ id: this.ids.next(), projectId: input.projectId, kind: input.kind, value: input.value, createdAt: this.clock.now() });
    if (isLeft(rule)) return rule;

    const existing = await this.rules.listFor(input.projectId);
    if (existing.some((other) => other.sameAs(rule.value))) return left(new DuplicateLogDropRuleError());
    if (existing.length >= MAX_LOG_DROP_RULES) return left(new LogDropRulesLimitError());

    await this.rules.add(rule.value);
    return right(viewOf(rule.value));
  }
}

export class RemoveLogDropRule {
  constructor(private readonly rules: LogDropRuleRepository) {}

  async execute(input: { projectId: string; id: string }): Promise<Either<LogDropRuleNotFoundError, void>> {
    return (await this.rules.remove(input.projectId, input.id)) ? right() : left(new LogDropRuleNotFoundError());
  }
}
