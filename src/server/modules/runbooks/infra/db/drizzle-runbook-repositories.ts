import { and, asc, eq } from 'drizzle-orm';
import { errorGroups } from '../../../../../infrastructure/database/schema/query.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { RunbookErrorGroups, RunbookRepository } from '../../application/usecases/runbook-ports.js';
import { type ErrorGroupFacts, Runbook } from '../../domain/runbook.js';
import { runbookErrorGroups, runbooks } from './schema.js';

export class DrizzleRunbookRepository implements RunbookRepository {
  constructor(private readonly database: Database) {}

  async findById(projectId: string, id: string): Promise<Runbook | null> {
    const [row] = await this.database.select().from(runbooks).where(and(eq(runbooks.projectId, projectId), eq(runbooks.id, id))).limit(1);
    return row ? Runbook.restore(row) : null;
  }

  async listByProject(projectId: string): Promise<Runbook[]> {
    const rows = await this.database.select().from(runbooks).where(eq(runbooks.projectId, projectId)).orderBy(asc(runbooks.title));
    return rows.map((row) => Runbook.restore(row));
  }

  async save(runbook: Runbook): Promise<void> {
    const { id, projectId, ...changes } = runbook.snapshot();
    await this.database
      .insert(runbooks)
      .values({ id, projectId, ...changes })
      .onConflictDoUpdate({ target: runbooks.id, set: changes });
  }

  async delete(projectId: string, id: string): Promise<boolean> {
    const deleted = await this.database
      .delete(runbooks)
      .where(and(eq(runbooks.projectId, projectId), eq(runbooks.id, id)))
      .returning({ id: runbooks.id });
    return deleted.length > 0;
  }

  async pinnedTo(errorGroupId: string): Promise<string[]> {
    const rows = await this.database.select({ runbookId: runbookErrorGroups.runbookId }).from(runbookErrorGroups).where(eq(runbookErrorGroups.errorGroupId, errorGroupId));
    return rows.map((row) => row.runbookId);
  }

  async pin(runbookId: string, errorGroupId: string): Promise<void> {
    await this.database.insert(runbookErrorGroups).values({ runbookId, errorGroupId }).onConflictDoNothing();
  }

  async unpin(runbookId: string, errorGroupId: string): Promise<void> {
    await this.database.delete(runbookErrorGroups).where(and(eq(runbookErrorGroups.runbookId, runbookId), eq(runbookErrorGroups.errorGroupId, errorGroupId)));
  }
}

export class DrizzleRunbookErrorGroups implements RunbookErrorGroups {
  constructor(private readonly database: Database) {}

  async find(projectId: string, errorGroupId: string): Promise<ErrorGroupFacts | null> {
    const [row] = await this.database
      .select({ id: errorGroups.id, title: errorGroups.title, type: errorGroups.type, services: errorGroups.services })
      .from(errorGroups)
      .where(and(eq(errorGroups.projectId, projectId), eq(errorGroups.id, errorGroupId)))
      .limit(1);
    return row ? { ...row, services: Array.isArray(row.services) ? row.services.map(String) : [] } : null;
  }
}
