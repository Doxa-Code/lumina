import { and, eq, isNull, type SQL } from 'drizzle-orm';
import { type Either, left, right } from '../../../../../shared/either.js';
import type { Database } from '../../../../kernel/infra/db/client.js';
import { UserChangedMeanwhileError, type UserRepository } from '../../application/usecases/user-repository.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import { users } from './schema.js';
import { changedColumnsOf, guardedColumnsOf, rowToUser, userToRow, type UserRow } from './user-mapper.js';

export class DrizzleUserRepository implements UserRepository {
  /**
   * The row each user was found with. Other code (the legacy routers) still writes to `users`, so saving
   * writes only the columns the user changed since then, and keeps what that code changed meanwhile.
   */
  private readonly foundRows = new WeakMap<User, UserRow>();

  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ? this.userOf(row) : null;
  }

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

  async save(user: User): Promise<Either<UserChangedMeanwhileError, void>> {
    const row = userToRow(user);
    const found = this.foundRows.get(user);

    if (found) {
      const changes = changedColumnsOf(found, row);
      if (Object.keys(changes).length > 0) {
        // Each changed column must still hold the value it was found with: otherwise someone else changed it.
        const unchangedMeanwhile: SQL[] = guardedColumnsOf(changes).map((column) => {
          const value = found[column];
          return value === null ? isNull(users[column]) : eq(users[column], value);
        });
        const updated = await this.db
          .update(users)
          .set(changes)
          .where(and(eq(users.id, user.id), ...unchangedMeanwhile))
          .returning({ id: users.id });
        if (updated.length === 0) return left(new UserChangedMeanwhileError());
      }
    } else {
      // A user this repository did not find: added, or replaced whole when it already exists.
      const changes: Partial<UserRow> = { ...row };
      delete changes.id;
      delete changes.createdAt;
      await this.db.insert(users).values(row).onConflictDoUpdate({ target: users.id, set: changes });
    }

    this.foundRows.set(user, row);
    return right();
  }

  private userOf(row: UserRow): User {
    const user = rowToUser(row);
    this.foundRows.set(user, row);
    return user;
  }
}
