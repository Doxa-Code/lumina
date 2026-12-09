import { applyDropRules } from '../../domain/log-drop-rule.js';
import { type LogRecord, withStructuredBody } from '../../domain/log-record.js';
import type { LogDropRuleRepository } from './log-drop-rule-repository.js';
import type { LogStore } from './log-store.js';

/** Stores the logs a project sent over OTLP: structured bodies become attributes, then the drop rules apply. */
export class IngestLogs {
  constructor(
    private readonly rules: LogDropRuleRepository,
    private readonly store: LogStore,
  ) {}

  async execute(input: { projectId: string; records: readonly LogRecord[] }): Promise<{ stored: number; dropped: number }> {
    if (input.records.length === 0) return { stored: 0, dropped: 0 };
    const rules = await this.rules.listFor(input.projectId);
    const kept = input.records.flatMap((record) => {
      const prepared = applyDropRules(withStructuredBody(record), rules);
      return prepared ? [prepared] : [];
    });
    if (kept.length > 0) await this.store.insert(input.projectId, kept);
    return { stored: kept.length, dropped: input.records.length - kept.length };
  }
}
