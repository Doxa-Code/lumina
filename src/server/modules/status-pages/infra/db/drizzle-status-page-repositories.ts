import { and, asc, desc, eq, gte, inArray, ne, or } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { StatusIncidentRepository, StatusPageRepository } from '../../application/usecases/status-page-ports.js';
import { StatusIncident } from '../../domain/status-incident.js';
import { StatusPage } from '../../domain/status-page.js';
import { statusIncidentUpdates, statusIncidents, statusPages } from './schema.js';

export class DrizzleStatusPageRepository implements StatusPageRepository {
  constructor(private readonly database: Database) {}

  async findByProject(projectId: string): Promise<StatusPage | null> {
    const [row] = await this.database.select().from(statusPages).where(eq(statusPages.projectId, projectId)).limit(1);
    return row ? StatusPage.restore(row) : null;
  }

  async findBySlug(slug: string): Promise<StatusPage | null> {
    const [row] = await this.database.select().from(statusPages).where(eq(statusPages.slug, slug)).limit(1);
    return row ? StatusPage.restore(row) : null;
  }

  async save(page: StatusPage): Promise<void> {
    const { id, projectId, ...changes } = page.snapshot();
    await this.database
      .insert(statusPages)
      .values({ id, projectId, ...changes })
      .onConflictDoUpdate({ target: statusPages.id, set: changes });
  }
}

export class DrizzleStatusIncidentRepository implements StatusIncidentRepository {
  constructor(private readonly database: Database) {}

  async findById(projectId: string, id: string): Promise<StatusIncident | null> {
    const [incident] = await this.withUpdates(
      await this.database
        .select()
        .from(statusIncidents)
        .where(and(eq(statusIncidents.projectId, projectId), eq(statusIncidents.id, id)))
        .limit(1),
    );
    return incident ?? null;
  }

  async listRecent(projectId: string, since: Date, limit: number): Promise<StatusIncident[]> {
    return this.withUpdates(
      await this.database
        .select()
        .from(statusIncidents)
        .where(and(eq(statusIncidents.projectId, projectId), or(ne(statusIncidents.status, 'resolved'), gte(statusIncidents.startedAt, since))))
        .orderBy(desc(statusIncidents.startedAt))
        .limit(limit),
    );
  }

  async save(incident: StatusIncident): Promise<void> {
    const { updates, id, projectId, ...changes } = incident.snapshot();
    await this.database.transaction(async (transaction) => {
      await transaction
        .insert(statusIncidents)
        .values({ id, projectId, ...changes })
        .onConflictDoUpdate({ target: statusIncidents.id, set: { status: changes.status, resolvedAt: changes.resolvedAt } });
      await transaction
        .insert(statusIncidentUpdates)
        .values(updates.map((update) => ({ ...update, incidentId: id })))
        .onConflictDoNothing();
    });
  }

  private async withUpdates(rows: Array<typeof statusIncidents.$inferSelect>): Promise<StatusIncident[]> {
    if (rows.length === 0) return [];
    const updates = await this.database
      .select()
      .from(statusIncidentUpdates)
      .where(inArray(statusIncidentUpdates.incidentId, rows.map((row) => row.id)))
      .orderBy(asc(statusIncidentUpdates.postedAt));
    return rows.map((row) =>
      StatusIncident.restore({
        ...row,
        updates: updates
          .filter((update) => update.incidentId === row.id)
          .map(({ id, status, message, postedAt }) => ({ id, status, message, postedAt })),
      }),
    );
  }
}
