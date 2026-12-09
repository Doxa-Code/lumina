import type { LogDropRule } from '../../domain/log-drop-rule.js';

export interface LogDropRuleRepository {
  /** The rules of the project, oldest first. */
  listFor(projectId: string): Promise<LogDropRule[]>;
  add(rule: LogDropRule): Promise<void>;
  /** False when the project has no rule with the id. */
  remove(projectId: string, id: string): Promise<boolean>;
}
