import { type Either, left, right } from '../../../../../shared/either.js';
import { UserChangedMeanwhileError, type UserRepository } from '../../application/usecases/user-repository.js';
import type { Email } from '../../domain/email.js';
import type { User } from '../../domain/user.js';
import { changedColumnsOf, guardedColumnsOf, rowToUser, sameColumnValue, userToRow, type UserRow } from './user-mapper.js';

/** Keeps the same rows the database would, so a found user is a copy, as it is with Postgres. */
export class InMemoryUserRepository implements UserRepository {
  private readonly rows = new Map<string, UserRow>();
  /** The row each user was found with, as the Drizzle repository keeps it. */
  private readonly foundRows = new WeakMap<User, UserRow>();

  async findById(id: string): Promise<User | null> {
    return this.findBy((row) => row.id === id);
  }

  async findByEmail(email: Email): Promise<User | null> {
    return this.findBy((row) => row.email === email.value);
  }

  async findByPasswordResetTokenHash(tokenHash: string): Promise<User | null> {
    return this.findBy((row) => row.passwordResetTokenHash === tokenHash);
  }

  async save(user: User): Promise<Either<UserChangedMeanwhileError, void>> {
    const row = userToRow(user);
    const found = this.foundRows.get(user);
    const current = this.rows.get(user.id);

    if (found && current) {
      const changes = changedColumnsOf(found, row);
      const changedMeanwhile = guardedColumnsOf(changes).some((column) => !sameColumnValue(current[column], found[column]));
      if (changedMeanwhile) return left(new UserChangedMeanwhileError());
      this.rows.set(user.id, { ...current, ...changes });
    } else {
      this.rows.set(user.id, row);
    }

    this.foundRows.set(user, row);
    return right();
  }

  private findBy(matches: (row: UserRow) => boolean): User | null {
    const row = [...this.rows.values()].find(matches);
    if (!row) return null;
    const user = rowToUser(row);
    this.foundRows.set(user, row);
    return user;
  }
}
