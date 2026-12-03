import { eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { UserRepository } from '../../application/usecases/user-repository.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import { users } from './schema.js';
import { rowToUser, userToRow } from './user-mapper.js';

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findByEmail(email: Email): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email.value)).limit(1);
    return row ? rowToUser(row) : null;
  }

  async findByPasswordResetTokenHash(tokenHash: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.passwordResetTokenHash, tokenHash))
      .limit(1);
    return row ? rowToUser(row) : null;
  }

  async save(user: User): Promise<void> {
    const row = userToRow(user);
    // An existing user keeps its id and its creation date.
    const changes: Partial<typeof row> = { ...row };
    delete changes.id;
    delete changes.createdAt;
    await this.db.insert(users).values(row).onConflictDoUpdate({ target: users.id, set: changes });
  }
}
