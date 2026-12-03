import { Email } from '../../domain/email.js';
import { PasswordReset } from '../../domain/password-reset.js';
import { User } from '../../domain/user.js';
import type { users } from './schema.js';

export type UserRow = typeof users.$inferSelect;

function rowToPasswordReset(row: UserRow): PasswordReset | undefined {
  if (!row.passwordResetTokenHash || !row.passwordResetRequestedAt || !row.passwordResetExpiresAt) {
    return undefined;
  }
  return PasswordReset.restore({
    tokenHash: row.passwordResetTokenHash,
    requestedAt: row.passwordResetRequestedAt,
    expiresAt: row.passwordResetExpiresAt,
  });
}

export function rowToUser(row: UserRow): User {
  return User.reconstitute({
    id: row.id,
    email: Email.restore(row.email),
    passwordHash: row.passwordHash,
    name: row.name,
    avatarUrl: row.avatarUrl ?? undefined,
    emailVerified: row.emailVerified,
    passwordReset: rowToPasswordReset(row),
    passwordChangedAt: row.passwordChangedAt ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function userToRow(user: User): UserRow {
  const passwordReset = user.passwordReset;
  return {
    id: user.id,
    email: user.email.value,
    passwordHash: user.passwordHash,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    emailVerified: user.emailVerified,
    passwordResetTokenHash: passwordReset?.tokenHash ?? null,
    passwordResetRequestedAt: passwordReset?.requestedAt ?? null,
    passwordResetExpiresAt: passwordReset?.expiresAt ?? null,
    passwordChangedAt: user.passwordChangedAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const sameValue = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

/** The columns of `row` that differ from `found`. */
export function changedColumnsOf(found: UserRow, row: UserRow): Partial<UserRow> {
  return Object.fromEntries(
    Object.entries(row).filter(([column, value]) => !sameValue(value, found[column as keyof UserRow])),
  ) as Partial<UserRow>;
}

/**
 * The changed columns that must still hold their found value for a save to go through. `updatedAt` is left out:
 * every change touches it, and the database keeps it with more precision than a JavaScript date.
 */
export function guardedColumnsOf(changes: Partial<UserRow>): Array<keyof UserRow> {
  return (Object.keys(changes) as Array<keyof UserRow>).filter((column) => column !== 'updatedAt');
}

export function sameColumnValue(a: unknown, b: unknown): boolean {
  return sameValue(a, b);
}
