import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { HelpdeskIntegrationRepository, HelpdeskTicketRepository } from '../../application/usecases/helpdesk-ports.js';
import { HelpdeskIntegration } from '../../domain/helpdesk-integration.js';
import { HelpdeskTicket } from '../../domain/helpdesk-ticket.js';
import { helpdeskIntegrations, helpdeskTickets } from './schema.js';

export class DrizzleHelpdeskIntegrationRepository implements HelpdeskIntegrationRepository {
  constructor(private readonly database: Database) {}

  async find(projectId: string): Promise<HelpdeskIntegration | null> {
    const [row] = await this.database.select().from(helpdeskIntegrations).where(eq(helpdeskIntegrations.projectId, projectId)).limit(1);
    return row ? HelpdeskIntegration.restore(row) : null;
  }

  async save(integration: HelpdeskIntegration): Promise<void> {
    const { projectId, ...changes } = integration.snapshot();
    await this.database
      .insert(helpdeskIntegrations)
      .values({ projectId, ...changes })
      .onConflictDoUpdate({ target: helpdeskIntegrations.projectId, set: changes });
  }
}

export class DrizzleHelpdeskTicketRepository implements HelpdeskTicketRepository {
  constructor(private readonly database: Database) {}

  async listByErrorGroup(projectId: string, errorGroupId: string): Promise<HelpdeskTicket[]> {
    const rows = await this.database
      .select()
      .from(helpdeskTickets)
      .where(and(eq(helpdeskTickets.projectId, projectId), eq(helpdeskTickets.errorGroupId, errorGroupId)))
      .orderBy(desc(helpdeskTickets.createdAt));
    return rows.map((row) => HelpdeskTicket.restore(row));
  }

  async save(ticket: HelpdeskTicket): Promise<void> {
    await this.database.insert(helpdeskTickets).values(ticket.snapshot());
  }
}
