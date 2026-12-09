import { describe, expect, it } from 'vitest';
import { Email } from './email.js';
import { User } from './user.js';

const REGISTERED_AT = new Date('2026-08-17T12:00:00.000Z');
const NOW = new Date('2026-12-03T10:00:00.000Z');
const secondsLater = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);
const minutesLater = (minutes: number) => secondsLater(minutes * 60);

function registeredUser(): User {
  return User.reconstitute({
    id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01',
    email: Email.restore('ada@example.com'),
    passwordHash: 'old-password-hash',
    name: 'Ada Lovelace',
    emailVerified: true,
    createdAt: REGISTERED_AT,
    updatedAt: REGISTERED_AT,
  });
}

describe('User', () => {
  describe('creating', () => {
    it('starts with a normalized email, not verified, and no pending password reset', () => {
      const created = User.create({ email: ' Ada@Example.com ', passwordHash: 'hash', name: ' Ada Lovelace ' });

      expect(created).toMatchObject({ ok: true });
      const user = created.ok ? created.value : undefined;
      expect(user?.email.value).toBe('ada@example.com');
      expect(user?.name).toBe('Ada Lovelace');
      expect(user?.emailVerified).toBe(false);
      expect(user?.passwordReset).toBeUndefined();
    });

    it('rejects an invalid email', () => {
      const created = User.create({ email: 'ada', passwordHash: 'hash', name: 'Ada' });

      expect(created).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'EMAIL_INVALID' } });
    });
  });

  describe('requesting a password reset', () => {
    it('keeps the hash of the token, valid for 60 minutes', () => {
      const user = registeredUser();

      const requested = user.requestPasswordReset('token-hash', NOW);

      expect(requested).toEqual({ ok: true, value: undefined });
      expect(user.passwordReset?.matches('token-hash')).toBe(true);
      expect(user.passwordReset?.requestedAt).toEqual(NOW);
      expect(user.passwordReset?.expiresAt).toEqual(minutesLater(60));
      expect(user.updatedAt).toEqual(NOW);
    });

    it('does not change the password until the reset is completed', () => {
      const user = registeredUser();

      user.requestPasswordReset('token-hash', NOW);

      expect(user.passwordHash).toBe('old-password-hash');
    });

    it('refuses a second request within 60 seconds and keeps the first token', () => {
      const user = registeredUser();
      user.requestPasswordReset('first-hash', NOW);

      const again = user.requestPasswordReset('second-hash', secondsLater(20));

      expect(again).toMatchObject({
        ok: false,
        error: { kind: 'RATE_LIMITED', code: 'PASSWORD_RESET_REQUESTED_TOO_RECENTLY', params: { retryAfterSeconds: 40 } },
      });
      expect(user.passwordReset?.matches('first-hash')).toBe(true);
    });

    it('replaces the pending reset once the cooldown is over, so the previous token stops working', () => {
      const user = registeredUser();
      user.requestPasswordReset('first-hash', NOW);

      const again = user.requestPasswordReset('second-hash', secondsLater(60));

      expect(again.ok).toBe(true);
      expect(user.passwordReset?.matches('first-hash')).toBe(false);
      expect(user.passwordReset?.matches('second-hash')).toBe(true);
      expect(user.passwordReset?.expiresAt).toEqual(new Date(secondsLater(60).getTime() + 60 * 60_000));
    });
  });

  describe('withdrawing a password reset', () => {
    it('drops the pending reset so a new one can be requested right away', () => {
      const user = registeredUser();
      user.requestPasswordReset('first-hash', NOW);

      user.withdrawPasswordReset(secondsLater(1));

      expect(user.passwordReset).toBeUndefined();
      expect(user.requestPasswordReset('second-hash', secondsLater(2)).ok).toBe(true);
    });
  });

  describe('completing a password reset', () => {
    it('replaces the password and consumes the token', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);

      const completed = user.completePasswordReset('token-hash', 'new-password-hash', minutesLater(5));

      expect(completed).toEqual({ ok: true, value: undefined });
      expect(user.passwordHash).toBe('new-password-hash');
      expect(user.passwordReset).toBeUndefined();
      expect(user.updatedAt).toEqual(minutesLater(5));
    });

    it('refuses a token that was already used', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);
      user.completePasswordReset('token-hash', 'new-password-hash', minutesLater(5));

      const again = user.completePasswordReset('token-hash', 'another-password-hash', minutesLater(6));

      expect(again).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_INVALID' } });
      expect(user.passwordHash).toBe('new-password-hash');
    });

    it('refuses when no reset was requested', () => {
      const user = registeredUser();

      const completed = user.completePasswordReset('token-hash', 'new-password-hash', NOW);

      expect(completed).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_INVALID' } });
      expect(user.passwordHash).toBe('old-password-hash');
    });

    it('refuses a token that is not the one requested', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);

      const completed = user.completePasswordReset('another-hash', 'new-password-hash', minutesLater(5));

      expect(completed).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_INVALID' } });
      expect(user.passwordHash).toBe('old-password-hash');
      expect(user.passwordReset?.matches('token-hash')).toBe(true);
    });

    it('refuses an expired token and keeps the password', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);

      const completed = user.completePasswordReset('token-hash', 'new-password-hash', minutesLater(60));

      expect(completed).toMatchObject({ ok: false, error: { kind: 'BUSINESS_RULE', code: 'PASSWORD_RESET_TOKEN_EXPIRED' } });
      expect(user.passwordHash).toBe('old-password-hash');
    });
  });

  describe('accepting a session', () => {
    it('accepts any session while the password was never changed', () => {
      expect(registeredUser().acceptsSessionIssuedAt(REGISTERED_AT)).toBe(true);
    });

    it('ends the sessions started before the password was reset', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);
      user.completePasswordReset('token-hash', 'new-password-hash', minutesLater(5));

      expect(user.passwordChangedAt).toEqual(minutesLater(5));
      expect(user.acceptsSessionIssuedAt(minutesLater(4))).toBe(false);
      expect(user.acceptsSessionIssuedAt(secondsLater(5 * 60 - 1))).toBe(false);
    });

    it('accepts a session started in the same second as the new password or after it', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);
      user.completePasswordReset('token-hash', 'new-password-hash', new Date(minutesLater(5).getTime() + 400));

      // A session token tells its start in whole seconds.
      expect(user.acceptsSessionIssuedAt(minutesLater(5))).toBe(true);
      expect(user.acceptsSessionIssuedAt(minutesLater(6))).toBe(true);
    });
  });

  describe('renaming', () => {
    it('takes the new name without the spaces at the ends', () => {
      const user = registeredUser();

      const renamed = user.rename('  Augusta Ada King  ', NOW);

      expect(renamed).toEqual({ ok: true, value: undefined });
      expect(user.name).toBe('Augusta Ada King');
      expect(user.updatedAt).toEqual(NOW);
    });

    it('refuses a blank name and keeps the current one', () => {
      const user = registeredUser();

      const renamed = user.rename('   ', NOW);

      expect(renamed).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'USER_NAME_INVALID' } });
      expect(user.name).toBe('Ada Lovelace');
      expect(user.updatedAt).toEqual(REGISTERED_AT);
    });

    it('refuses a name longer than 255 characters', () => {
      const user = registeredUser();

      expect(user.rename('a'.repeat(255), NOW)).toEqual({ ok: true, value: undefined });
      expect(user.rename('a'.repeat(256), NOW)).toMatchObject({ ok: false, error: { code: 'USER_NAME_INVALID' } });
    });
  });

  describe('changing the email', () => {
    it('takes the new email, which is not verified yet', () => {
      const user = registeredUser();

      user.changeEmail(Email.restore('ada@lovelace.dev'), NOW);

      expect(user.email.value).toBe('ada@lovelace.dev');
      expect(user.emailVerified).toBe(false);
      expect(user.updatedAt).toEqual(NOW);
    });

    it('keeps the email verified when it is the same', () => {
      const user = registeredUser();

      user.changeEmail(Email.restore('ada@example.com'), NOW);

      expect(user.emailVerified).toBe(true);
      expect(user.updatedAt).toEqual(REGISTERED_AT);
    });
  });

  describe('changing the password', () => {
    it('replaces the password hash and ends the sessions started before the change', () => {
      const user = registeredUser();

      user.changePassword('new-password-hash', minutesLater(5));

      expect(user.passwordHash).toBe('new-password-hash');
      expect(user.passwordChangedAt).toEqual(minutesLater(5));
      expect(user.updatedAt).toEqual(minutesLater(5));
      expect(user.acceptsSessionIssuedAt(minutesLater(4))).toBe(false);
      expect(user.acceptsSessionIssuedAt(minutesLater(5))).toBe(true);
    });

    it('drops the pending password reset, whose token stops working', () => {
      const user = registeredUser();
      user.requestPasswordReset('token-hash', NOW);

      user.changePassword('new-password-hash', minutesLater(5));

      expect(user.passwordReset).toBeUndefined();
    });
  });

  it('never exposes the password or the reset token in its public shape', () => {
    const user = registeredUser();
    user.requestPasswordReset('token-hash', NOW);

    expect(JSON.stringify(user.toJSON())).not.toContain('hash');
  });
});
