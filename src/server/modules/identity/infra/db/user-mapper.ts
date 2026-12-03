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
