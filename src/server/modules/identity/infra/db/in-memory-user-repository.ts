import type { UserRepository } from '../../application/usecases/user-repository.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import { rowToUser, userToRow, type UserRow } from './user-mapper.js';

/** Keeps the same rows the database would, so a found user is a copy, as it is with Postgres. */
export class InMemoryUserRepository implements UserRepository {
  private readonly rows = new Map<string, UserRow>();

  async findByEmail(email: Email): Promise<User | null> {
    return this.findBy((row) => row.email === email.value);
  }

  async findByPasswordResetTokenHash(tokenHash: string): Promise<User | null> {
    return this.findBy((row) => row.passwordResetTokenHash === tokenHash);
  }

  async save(user: User): Promise<void> {
    this.rows.set(user.id, userToRow(user));
  }

  private findBy(matches: (row: UserRow) => boolean): User | null {
    const row = [...this.rows.values()].find(matches);
    return row ? rowToUser(row) : null;
  }
}
