import { describe, expect, it } from 'vitest';
import { left, right } from '../../../../../shared/either.js';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';
import { InMemoryUserRepository } from '../../infra/db/in-memory-user-repository.js';
import type { Clock } from './clock.js';
import { type PasswordResetEmail, PasswordResetEmailNotSentError, type PasswordResetMailer } from './password-reset-mailer.js';
import type { PasswordResetTokens } from './password-reset-tokens.js';
import { RequestPasswordReset } from './request-password-reset.js';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const ADA = Email.restore('ada@example.com');

async function setup() {
  const users = new InMemoryUserRepository();
  await users.save(
    User.reconstitute({
      id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01',
      email: ADA,
      passwordHash: 'old-password-hash',
      name: 'Ada Lovelace',
      emailVerified: true,
      createdAt: new Date('2026-08-17T12:00:00.000Z'),
      updatedAt: new Date('2026-08-17T12:00:00.000Z'),
    }),
  );

  let issued = 0;
  const tokens: PasswordResetTokens = {
    issue: () => {
      issued += 1;
      return { token: `token-${issued}`, tokenHash: `hash-of-token-${issued}` };
    },
    hashOf: (token) => `hash-of-${token}`,
  };

  const sent: PasswordResetEmail[] = [];
  const delivery = { fails: false };
  const mailer: PasswordResetMailer = {
    send: async (email) => {
      if (delivery.fails) return left(new PasswordResetEmailNotSentError());
      sent.push(email);
      return right();
    },
  };

  let now = NOW;
  const clock: Clock = { now: () => now };
  const waitSeconds = (seconds: number) => {
    now = new Date(now.getTime() + seconds * 1000);
  };

  return { users, sent, delivery, waitSeconds, requestPasswordReset: new RequestPasswordReset(users, tokens, mailer, clock) };
}

describe('RequestPasswordReset', () => {
  it('sends the token to the email of the user and keeps only its hash, valid for 60 minutes', async () => {
    const { users, sent, requestPasswordReset } = await setup();

    const result = await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(sent).toEqual([{ to: 'ada@example.com', recipientName: 'Ada Lovelace', token: 'token-1' }]);
    const user = await users.findByEmail(ADA);
    expect(user?.passwordReset?.tokenHash).toBe('hash-of-token-1');
    expect(user?.passwordReset?.expiresAt).toEqual(new Date('2026-12-03T11:00:00.000Z'));
    expect(user?.passwordHash).toBe('old-password-hash');
  });

  it('finds the user whatever the letter case and the surrounding spaces of the email typed', async () => {
    const { sent, requestPasswordReset } = await setup();

    await requestPasswordReset.execute({ email: '  ADA@Example.com ' });

    expect(sent.map((email) => email.to)).toEqual(['ada@example.com']);
  });

  it('answers the same when no user has the email, and sends nothing', async () => {
    const { sent, requestPasswordReset } = await setup();

    const result = await requestPasswordReset.execute({ email: 'nobody@example.com' });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(sent).toEqual([]);
  });

  it('answers the same to a second request within 60 seconds, without another email or another token', async () => {
    const { users, sent, waitSeconds, requestPasswordReset } = await setup();
    await requestPasswordReset.execute({ email: 'ada@example.com' });
    waitSeconds(30);

    const result = await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(sent).toHaveLength(1);
    expect((await users.findByEmail(ADA))?.passwordReset?.tokenHash).toBe('hash-of-token-1');
  });

  it('sends a new token after the cooldown, and the previous token stops working', async () => {
    const { users, sent, waitSeconds, requestPasswordReset } = await setup();
    await requestPasswordReset.execute({ email: 'ada@example.com' });
    waitSeconds(60);

    await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect(sent.map((email) => email.token)).toEqual(['token-1', 'token-2']);
    expect((await users.findByEmail(ADA))?.passwordReset?.tokenHash).toBe('hash-of-token-2');
    expect(await users.findByPasswordResetTokenHash('hash-of-token-1')).toBeNull();
  });

  it('rejects an email that is not an address', async () => {
    const { sent, requestPasswordReset } = await setup();

    const result = await requestPasswordReset.execute({ email: 'ada' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'EMAIL_INVALID' } });
    expect(sent).toEqual([]);
  });

  it('answers the same when the email cannot be sent, so a failure never tells that the account exists', async () => {
    const { users, sent, delivery, requestPasswordReset } = await setup();
    delivery.fails = true;

    const failed = await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect(failed).toEqual({ ok: true, value: undefined });
    expect(sent).toEqual([]);
    expect((await users.findByEmail(ADA))?.passwordReset).toBeUndefined();
  });

  it('withdraws the reset whose email was not sent, so it can be requested again right away', async () => {
    const { users, sent, delivery, requestPasswordReset } = await setup();
    delivery.fails = true;

    await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect((await users.findByEmail(ADA))?.passwordReset).toBeUndefined();

    delivery.fails = false;
    const retried = await requestPasswordReset.execute({ email: 'ada@example.com' });

    expect(retried).toEqual({ ok: true, value: undefined });
    expect(sent.map((email) => email.token)).toEqual(['token-2']);
  });
});
