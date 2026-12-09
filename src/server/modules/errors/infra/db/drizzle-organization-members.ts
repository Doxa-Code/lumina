import { asc, eq } from 'drizzle-orm';
import { organizationMembers, users } from '../../../../../infrastructure/database/schema/index.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { OrganizationMembers } from '../../application/usecases/organization-members.js';

export class DrizzleOrganizationMembers implements OrganizationMembers {
  constructor(private readonly db: Database) {}

  async of(organizationId: string) {
    return this.db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(organizationMembers)
      .innerJoin(users, eq(organizationMembers.userId, users.id))
      .where(eq(organizationMembers.organizationId, organizationId))
      .orderBy(asc(users.name));
  }
}
