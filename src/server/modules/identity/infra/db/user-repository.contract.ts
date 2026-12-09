import { beforeEach, describe, expect, it } from 'vitest';
import type { UserRepository } from '../../application/usecases/user-repository.js';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';

const REGISTERED_AT = new Date('2026-08-17T12:00:00.000Z');
const NOW = new Date('2026-12-03T10:00:00.123Z');
const minutesLater = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

function registeredUser(overrides: { id: string; email: string; avatarUrl?: string }): User {
  return User.reconstitute({
    id: overrides.id,
    email: Email.restore(overrides.email),
    passwordHash: 'old-password-hash',
    name: 'Ada Lovelace',
    avatarUrl: overrides.avatarUrl,
    emailVerified: true,
    createdAt: REGISTERED_AT,
    updatedAt: REGISTERED_AT,
  });
}

const ada = () => registeredUser({ id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01', email: 'ada@example.com' });
const grace = () =>
  registeredUser({ id: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02', email: 'grace@example.com', avatarUrl: 'https://example.com/grace.png' });

/**
 * What every UserRepository must do. It runs against the in-memory fake (unit) and against Postgres
 * (integration); `createRepository` returns a repository with no users.
 */
export function describeUserRepositoryContract(name: string, createRepository: () => Promise<UserRepository>): void {
  describe(`${name} as a UserRepository`, () => {
    let repository: UserRepository;

    beforeEach(async () => {
      repository = await createRepository();
    });

    it('finds a saved user by email, with everything it was saved with', async () => {
      await repository.save(grace());

      const found = await repository.findByEmail(Email.restore('grace@example.com'));

      expect(found?.id).toBe('0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02');
      expect(found?.email.value).toBe('grace@example.com');
      expect(found?.passwordHash).toBe('old-password-hash');
      expect(found?.name).toBe('Ada Lovelace');
      expect(found?.avatarUrl).toBe('https://example.com/grace.png');
      expect(found?.emailVerified).toBe(true);
      expect(found?.passwordReset).toBeUndefined();
      expect(found?.passwordChangedAt).toBeUndefined();
      expect(found?.createdAt).toEqual(REGISTERED_AT);
      expect(found?.updatedAt).toEqual(REGISTERED_AT);
    });

    it('finds a saved user by id', async () => {
      await repository.save(ada());
      await repository.save(grace());

      const found = await repository.findById('0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02');

      expect(found?.email.value).toBe('grace@example.com');
    });

    it('finds nobody by an id that no user has', async () => {
      await repository.save(ada());

      expect(await repository.findById('0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a09')).toBeNull();
    });

    it('saves the new name and email of a found user', async () => {
      await repository.save(ada());
      const found = await repository.findById('0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01');
      found?.rename('Augusta Ada King', NOW);
      found?.changeEmail(Email.restore('ada@lovelace.dev'), NOW);

      const saved = found ? await repository.save(found) : null;

      expect(saved).toEqual({ ok: true, value: undefined });
      const again = await repository.findById('0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01');
      expect(again?.name).toBe('Augusta Ada King');
      expect(again?.email.value).toBe('ada@lovelace.dev');
      expect(again?.emailVerified).toBe(false);
      expect(await repository.findByEmail(Email.restore('ada@example.com'))).toBeNull();
    });

    it('finds nobody by an email that no user has', async () => {
      await repository.save(ada());

      expect(await repository.findByEmail(Email.restore('nobody@example.com'))).toBeNull();
    });

    it('keeps a user without avatar as a user without avatar', async () => {
      await repository.save(ada());

      const found = await repository.findByEmail(Email.restore('ada@example.com'));

      expect(found?.avatarUrl).toBeUndefined();
    });

    it('finds the user by the token hash of the pending password reset, with its dates', async () => {
      const user = ada();
      user.requestPasswordReset('token-hash', NOW);
      await repository.save(user);
      await repository.save(grace());

      const found = await repository.findByPasswordResetTokenHash('token-hash');

      expect(found?.id).toBe(user.id);
      expect(found?.passwordReset?.matches('token-hash')).toBe(true);
      expect(found?.passwordReset?.requestedAt).toEqual(NOW);
      expect(found?.passwordReset?.expiresAt).toEqual(minutesLater(60));
      expect(found?.updatedAt).toEqual(NOW);
    });

    it('finds nobody by a token hash that no pending password reset has', async () => {
      const user = ada();
      user.requestPasswordReset('token-hash', NOW);
      await repository.save(user);

      expect(await repository.findByPasswordResetTokenHash('another-hash')).toBeNull();
    });

    it('replaces a known user: the completed reset changes the password and frees the token', async () => {
      const user = ada();
      user.requestPasswordReset('token-hash', NOW);
      await repository.save(user);

      user.completePasswordReset('token-hash', 'new-password-hash', minutesLater(5));
      await repository.save(user);

      const found = await repository.findByEmail(Email.restore('ada@example.com'));
      expect(found?.passwordHash).toBe('new-password-hash');
      expect(found?.passwordReset).toBeUndefined();
      expect(found?.passwordChangedAt).toEqual(minutesLater(5));
      expect(found?.updatedAt).toEqual(minutesLater(5));
      expect(found?.createdAt).toEqual(REGISTERED_AT);
      expect(await repository.findByPasswordResetTokenHash('token-hash')).toBeNull();
    });

    it('refuses to save a user found before someone else saved a change to the same columns', async () => {
      await repository.save(ada());
      const first = await repository.findByEmail(Email.restore('ada@example.com'));
      const second = await repository.findByEmail(Email.restore('ada@example.com'));
      first?.requestPasswordReset('first-hash', NOW);
      second?.requestPasswordReset('second-hash', NOW);

      const firstSaved = first ? await repository.save(first) : null;
      const secondSaved = second ? await repository.save(second) : null;

      expect(firstSaved).toEqual({ ok: true, value: undefined });
      expect(secondSaved).toMatchObject({ ok: false, error: { kind: 'CONFLICT', code: 'USER_CHANGED_MEANWHILE' } });
      expect(await repository.findByPasswordResetTokenHash('first-hash')).not.toBeNull();
      expect(await repository.findByPasswordResetTokenHash('second-hash')).toBeNull();
    });

    it('saves the same user again after its own previous save', async () => {
      const user = ada();
      user.requestPasswordReset('token-hash', NOW);
      await repository.save(user);
      user.withdrawPasswordReset(minutesLater(1));

      expect(await repository.save(user)).toEqual({ ok: true, value: undefined });
      expect(await repository.findByPasswordResetTokenHash('token-hash')).toBeNull();
    });

    it('keeps what was saved until the user is saved again', async () => {
      await repository.save(ada());
      const found = await repository.findByEmail(Email.restore('ada@example.com'));

      found?.requestPasswordReset('token-hash', NOW);

      expect(await repository.findByPasswordResetTokenHash('token-hash')).toBeNull();
    });
  });
}
