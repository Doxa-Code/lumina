import { describe, expect, it } from 'vitest';
import { Email } from '../../domain/email.js';
import { User } from '../../domain/user.js';
import { InMemoryUserRepository } from '../../infra/db/in-memory-user-repository.js';
import type { Clock } from './clock.js';
import type { PasswordHasher } from './password-hasher.js';
import { UpdateProfile } from './update-profile.js';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const ADA_ID = '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01';
const GRACE_ID = '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02';

function registeredUser(id: string, email: string, name: string): User {
  return User.reconstitute({
    id,
    email: Email.restore(email),
    passwordHash: 'hashed(ada-password)',
    name,
    emailVerified: true,
    createdAt: new Date('2026-08-17T12:00:00.000Z'),
    updatedAt: new Date('2026-08-17T12:00:00.000Z'),
  });
}

/** Ada (whose password is `ada-password`) and Grace are registered. */
async function setup() {
  const users = new InMemoryUserRepository();
  await users.save(registeredUser(ADA_ID, 'ada@example.com', 'Ada Lovelace'));
  await users.save(registeredUser(GRACE_ID, 'grace@example.com', 'Grace Hopper'));
  const hasher: PasswordHasher = {
    hash: async (password) => `hashed(${password})`,
    verify: async (password, passwordHash) => passwordHash === `hashed(${password})`,
  };
  const clock: Clock = { now: () => NOW };
  return { users, updateProfile: new UpdateProfile(users, hasher, clock) };
}

describe('UpdateProfile', () => {
  it('renames the user without asking for the password, and answers the updated profile', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({ userId: ADA_ID, name: 'Augusta Ada King', email: 'ada@example.com' });

    expect(result).toEqual({
      ok: true,
      value: { id: ADA_ID, name: 'Augusta Ada King', email: 'ada@example.com', avatarUrl: null },
    });
    expect((await users.findById(ADA_ID))?.name).toBe('Augusta Ada King');
  });

  it('changes the email when the current password is right, and the new one starts not verified', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({
      userId: ADA_ID,
      name: 'Ada Lovelace',
      email: ' Ada@Lovelace.dev ',
      currentPassword: 'ada-password',
    });

    expect(result).toMatchObject({ ok: true, value: { email: 'ada@lovelace.dev' } });
    const ada = await users.findById(ADA_ID);
    expect(ada?.email.value).toBe('ada@lovelace.dev');
    expect(ada?.emailVerified).toBe(false);
  });

  it('treats the same email typed in another case as no change, so it needs no password', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({ userId: ADA_ID, name: 'Ada Lovelace', email: 'ADA@example.com' });

    expect(result).toMatchObject({ ok: true });
    expect((await users.findById(ADA_ID))?.emailVerified).toBe(true);
  });

  it('refuses to change the email without the current password, and changes nothing', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({ userId: ADA_ID, name: 'Augusta Ada King', email: 'ada@lovelace.dev' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'CURRENT_PASSWORD_INCORRECT' } });
    const ada = await users.findById(ADA_ID);
    expect(ada?.email.value).toBe('ada@example.com');
    expect(ada?.name).toBe('Ada Lovelace');
  });

  it('refuses to change the email with a wrong current password', async () => {
    const { updateProfile } = await setup();

    const result = await updateProfile.execute({
      userId: ADA_ID,
      name: 'Ada Lovelace',
      email: 'ada@lovelace.dev',
      currentPassword: 'a-guess',
    });

    expect(result).toMatchObject({ ok: false, error: { code: 'CURRENT_PASSWORD_INCORRECT' } });
  });

  it('refuses an email that another user has', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({
      userId: ADA_ID,
      name: 'Ada Lovelace',
      email: 'grace@example.com',
      currentPassword: 'ada-password',
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT', code: 'EMAIL_TAKEN' } });
    expect((await users.findById(ADA_ID))?.email.value).toBe('ada@example.com');
  });

  it('refuses an invalid email', async () => {
    const { updateProfile } = await setup();

    const result = await updateProfile.execute({ userId: ADA_ID, name: 'Ada Lovelace', email: 'ada', currentPassword: 'ada-password' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'EMAIL_INVALID' } });
  });

  it('refuses a blank name', async () => {
    const { users, updateProfile } = await setup();

    const result = await updateProfile.execute({ userId: ADA_ID, name: '  ', email: 'ada@example.com' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'USER_NAME_INVALID' } });
    expect((await users.findById(ADA_ID))?.name).toBe('Ada Lovelace');
  });

  it('answers not found for a user that no longer exists', async () => {
    const { updateProfile } = await setup();

    const result = await updateProfile.execute({
      userId: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a09',
      name: 'Nobody',
      email: 'nobody@example.com',
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'NOT_FOUND', code: 'USER_NOT_FOUND' } });
  });
});
