import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { LogDropRuleRepository } from '../../application/usecases/log-drop-rule-repository.js';
import { LogDropRule } from '../../domain/log-drop-rule.js';
import { logDropRules } from './schema.js';

export class DrizzleLogDropRuleRepository implements LogDropRuleRepository {
  constructor(private readonly db: Database) {}

  async listFor(projectId: string): Promise<LogDropRule[]> {
    const rows = await this.db.select().from(logDropRules).where(eq(logDropRules.projectId, projectId)).orderBy(asc(logDropRules.createdAt), asc(logDropRules.id));
    return rows.map((row) => LogDropRule.reconstitute(row));
  }

  async add(rule: LogDropRule): Promise<void> {
    await this.db.insert(logDropRules).values({ id: rule.id, projectId: rule.projectId, kind: rule.kind, value: rule.value, createdAt: rule.createdAt });
  }

  async remove(projectId: string, id: string): Promise<boolean> {
    const removed = await this.db
      .delete(logDropRules)
      .where(and(eq(logDropRules.projectId, projectId), eq(logDropRules.id, id)))
      .returning({ id: logDropRules.id });
    return removed.length > 0;
  }
}
