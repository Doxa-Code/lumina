import { describe, expect, it } from 'vitest';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';
import { InMemoryUserRepository } from '../../infra/db/in-memory-user-repository.js';
import { ChangePassword } from './change-password.js';
import type { Clock } from './clock.js';
import type { PasswordHasher } from './password-hasher.js';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const ADA_ID = '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01';

/** Ada is registered with the password `ada-password`. */
async function setup() {
  const users = new InMemoryUserRepository();
  await users.save(
    User.reconstitute({
      id: ADA_ID,
      email: Email.restore('ada@example.com'),
      passwordHash: 'hashed(ada-password)',
      name: 'Ada Lovelace',
      emailVerified: true,
      createdAt: new Date('2026-08-17T12:00:00.000Z'),
      updatedAt: new Date('2026-08-17T12:00:00.000Z'),
    }),
  );
  const hasher: PasswordHasher = {
    hash: async (password) => `hashed(${password})`,
    verify: async (password, passwordHash) => passwordHash === `hashed(${password})`,
  };
  const clock: Clock = { now: () => NOW };
  return { users, changePassword: new ChangePassword(users, hasher, clock) };
}

describe('ChangePassword', () => {
  it('replaces the password with the hash of the new one and ends the sessions started before', async () => {
    const { users, changePassword } = await setup();

    const result = await changePassword.execute({ userId: ADA_ID, currentPassword: 'ada-password', newPassword: 'a-new-password' });

    expect(result).toEqual({ ok: true, value: undefined });
    const ada = await users.findById(ADA_ID);
    expect(ada?.passwordHash).toBe('hashed(a-new-password)');
    expect(ada?.passwordChangedAt).toEqual(NOW);
  });

  it('refuses a wrong current password and keeps the password', async () => {
    const { users, changePassword } = await setup();

    const result = await changePassword.execute({ userId: ADA_ID, currentPassword: 'a-guess', newPassword: 'a-new-password' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'CURRENT_PASSWORD_INCORRECT' } });
    const ada = await users.findById(ADA_ID);
    expect(ada?.passwordHash).toBe('hashed(ada-password)');
    expect(ada?.passwordChangedAt).toBeUndefined();
  });

  it('answers not found for a user that no longer exists', async () => {
    const { changePassword } = await setup();

    const result = await changePassword.execute({
      userId: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a09',
      currentPassword: 'ada-password',
      newPassword: 'a-new-password',
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'NOT_FOUND', code: 'USER_NOT_FOUND' } });
  });
});
