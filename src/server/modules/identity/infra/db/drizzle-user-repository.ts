import { eq } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { UserRepository } from '../../application/usecases/user-repository.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import { users } from './schema.js';
import { rowToUser, userToRow, type UserRow } from './user-mapper.js';

const sameValue = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

export class DrizzleUserRepository implements UserRepository {
  /**
   * The row each user was found with. Other code (the legacy routers) still writes to `users`, so saving
   * writes only the columns the user changed since then, and keeps what that code changed meanwhile.
   */
  private readonly foundRows = new WeakMap<User, UserRow>();

  constructor(private readonly db: Database) {}

  async findByEmail(email: Email): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email.value)).limit(1);
    return row ? this.userOf(row) : null;
  }

  async findByPasswordResetTokenHash(tokenHash: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.passwordResetTokenHash, tokenHash))
      .limit(1);
    return row ? this.userOf(row) : null;
  }

  async save(user: User): Promise<void> {
    const row = userToRow(user);
    const found = this.foundRows.get(user);

    if (found) {
      const changes = Object.fromEntries(
        Object.entries(row).filter(([column, value]) => !sameValue(value, found[column as keyof UserRow])),
      ) as Partial<UserRow>;
      if (Object.keys(changes).length > 0) {
        await this.db.update(users).set(changes).where(eq(users.id, user.id));
      }
    } else {
      // A user this repository did not find: added, or replaced whole when it already exists.
      const changes: Partial<UserRow> = { ...row };
      delete changes.id;
      delete changes.createdAt;
      await this.db.insert(users).values(row).onConflictDoUpdate({ target: users.id, set: changes });
    }

    this.foundRows.set(user, row);
  }

  private userOf(row: UserRow): User {
    const user = rowToUser(row);
    this.foundRows.set(user, row);
    return user;
  }
}
