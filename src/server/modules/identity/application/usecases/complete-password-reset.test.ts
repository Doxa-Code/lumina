import { describe, expect, it } from 'vitest';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';
import { InMemoryUserRepository } from '../../infra/db/in-memory-user-repository.js';
import type { Clock } from './clock.js';
import { CompletePasswordReset } from './complete-password-reset.js';
import type { PasswordHasher } from './password-hasher.js';
import type { PasswordResetTokens } from './password-reset-tokens.js';

const REQUESTED_AT = new Date('2026-12-03T10:00:00.000Z');
const ADA = Email.restore('ada@example.com');

/** Ada asked for a password reset at 10:00 and received `the-token` by email. */
async function setup() {
  const tokens: PasswordResetTokens = {
    issue: () => ({ token: 'the-token', tokenHash: 'hash-of-the-token' }),
    hashOf: (token) => `hash-of-${token}`,
  };
  const hasher: PasswordHasher = {
    hash: async (password) => `hashed(${password})`,
    verify: async (password, passwordHash) => passwordHash === `hashed(${password})`,
  };

  const users = new InMemoryUserRepository();
  const ada = User.reconstitute({
    id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01',
    email: ADA,
    passwordHash: 'old-password-hash',
    name: 'Ada Lovelace',
    emailVerified: true,
    createdAt: new Date('2026-08-17T12:00:00.000Z'),
    updatedAt: new Date('2026-08-17T12:00:00.000Z'),
  });
  ada.requestPasswordReset(tokens.hashOf('the-token'), REQUESTED_AT);
  await users.save(ada);

  let now = REQUESTED_AT;
  const clock: Clock = { now: () => now };
  const waitMinutes = (minutes: number) => {
    now = new Date(now.getTime() + minutes * 60_000);
  };

  return { users, waitMinutes, completePasswordReset: new CompletePasswordReset(users, tokens, hasher, clock) };
}

describe('CompletePasswordReset', () => {
  it('replaces the password of the user who received the token with the hash of the new one', async () => {
    const { users, waitMinutes, completePasswordReset } = await setup();
    waitMinutes(10);

    const result = await completePasswordReset.execute({ token: 'the-token', newPassword: 'a-new-password' });

    expect(result).toEqual({ ok: true, value: undefined });
    const user = await users.findByEmail(ADA);
    expect(user?.passwordHash).toBe('hashed(a-new-password)');
    expect(user?.passwordReset).toBeUndefined();
  });

  it('refuses a token that was already used', async () => {
    const { users, completePasswordReset } = await setup();
    await completePasswordReset.execute({ token: 'the-token', newPassword: 'a-new-password' });

    const again = await completePasswordReset.execute({ token: 'the-token', newPassword: 'another-password' });

    expect(again).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_INVALID' } });
    expect((await users.findByEmail(ADA))?.passwordHash).toBe('hashed(a-new-password)');
  });

  it('refuses a token that nobody received', async () => {
    const { users, completePasswordReset } = await setup();

    const result = await completePasswordReset.execute({ token: 'a-guess', newPassword: 'a-new-password' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_INVALID' } });
    expect((await users.findByEmail(ADA))?.passwordHash).toBe('old-password-hash');
  });

  it('refuses the token 60 minutes after the request, and keeps the password', async () => {
    const { users, waitMinutes, completePasswordReset } = await setup();
    waitMinutes(60);

    const result = await completePasswordReset.execute({ token: 'the-token', newPassword: 'a-new-password' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_EXPIRED' } });
    expect((await users.findByEmail(ADA))?.passwordHash).toBe('old-password-hash');
  });

  it('lets only one of two uses of the same token at the same time change the password', async () => {
    const { users, waitMinutes, completePasswordReset } = await setup();
    waitMinutes(10);

    const results = await Promise.all([
      completePasswordReset.execute({ token: 'the-token', newPassword: 'first-new-password' }),
      completePasswordReset.execute({ token: 'the-token', newPassword: 'second-new-password' }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({ error: { code: 'PASSWORD_RESET_TOKEN_INVALID' } });
    expect((await users.findByEmail(ADA))?.passwordHash).toBe('hashed(first-new-password)');
  });
});
