import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { describe, expect, it } from 'vitest';
import { createAdapters, createContainer } from '../../../../../container.js';
import type { Database } from '../../../../../kernel/infra/db/client.js';
import type { TelemetryDatabase } from '../../../../../kernel/infra/db/telemetry-database.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { Email } from '../../../domain/email.js';
import { User } from '../../../domain/user.js';
import { InMemoryUserRepository } from '../../db/in-memory-user-repository.js';
import { verifyToken } from '../auth/jwt.js';
import { createAccountRouter } from './account-router.js';

const NOW = new Date('2026-12-08T10:00:00.000Z');
const ADA_ID = '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01';

/** The account procedures over HTTP, as the client calls them, signed in as Ada (password `ada-password`). */
async function setup() {
  const ada = User.reconstitute({
    id: ADA_ID,
    email: Email.restore('ada@example.com'),
    passwordHash: 'hashed(ada-password)',
    name: 'Ada Lovelace',
    emailVerified: true,
    createdAt: new Date('2026-08-17T12:00:00.000Z'),
    updatedAt: new Date('2026-08-17T12:00:00.000Z'),
  });
  const users = new InMemoryUserRepository();
  await users.save(ada);

  const container = createContainer({
    ...createAdapters({} as Database, {} as TelemetryDatabase, { production: false, appUrl: 'http://localhost:3000', resend: null }),
    users,
    passwordHasher: {
      hash: async (password) => `hashed(${password})`,
      verify: async (password, passwordHash) => passwordHash === `hashed(${password})`,
    },
    clock: { now: () => NOW },
  });
  const appRouter = router({ account: createAccountRouter(container) });

  const call = async (procedure: 'updateProfile' | 'changePassword', input: unknown, signedIn = true) => {
    const response = await fetchRequestHandler({
      endpoint: '/api/trpc',
      req: new Request(`http://tracklime.test/api/trpc/account.${procedure}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(superjson.serialize(input)),
      }),
      router: appRouter,
      createContext: () => ({ req: {} as never, res: {} as never, user: signedIn ? ada : undefined }),
    });
    const body = await response.json();
    const data = body.result?.data ? superjson.deserialize(body.result.data) : undefined;
    return { status: response.status, data, appError: body.error?.json?.data?.appError ?? null };
  };

  return { call, findAda: () => users.findById(ADA_ID) };
}

describe('account.updateProfile', () => {
  it('saves the name and answers the updated profile', async () => {
    const { call, findAda } = await setup();

    const response = await call('updateProfile', { name: 'Augusta Ada King', email: 'ada@example.com' });

    expect(response.status).toBe(200);
    expect(response.data).toEqual({ id: ADA_ID, name: 'Augusta Ada King', email: 'ada@example.com', avatarUrl: null });
    expect((await findAda())?.name).toBe('Augusta Ada King');
  });

  it('answers 400 with CURRENT_PASSWORD_INCORRECT when the email changes without the right password', async () => {
    const { call } = await setup();

    const response = await call('updateProfile', { name: 'Ada Lovelace', email: 'ada@lovelace.dev', currentPassword: 'a-guess' });

    expect(response.status).toBe(400);
    expect(response.appError).toMatchObject({ code: 'CURRENT_PASSWORD_INCORRECT' });
  });

  it('answers 401 to someone who is not signed in', async () => {
    const { call } = await setup();

    const response = await call('updateProfile', { name: 'Mallory', email: 'ada@example.com' }, false);

    expect(response.status).toBe(401);
  });
});

describe('account.changePassword', () => {
  it('changes the password and answers a new session token for the same user', async () => {
    const { call, findAda } = await setup();

    const response = await call('changePassword', { currentPassword: 'ada-password', newPassword: 'a-new-password' });

    expect(response.status).toBe(200);
    const { token } = response.data as { token: string };
    expect(verifyToken(token)?.userId).toBe(ADA_ID);
    expect((await findAda())?.passwordHash).toBe('hashed(a-new-password)');
  });

  it('answers 400 with CURRENT_PASSWORD_INCORRECT for a wrong current password', async () => {
    const { call, findAda } = await setup();

    const response = await call('changePassword', { currentPassword: 'a-guess', newPassword: 'a-new-password' });

    expect(response.status).toBe(400);
    expect(response.appError).toMatchObject({ code: 'CURRENT_PASSWORD_INCORRECT' });
    expect((await findAda())?.passwordHash).toBe('hashed(ada-password)');
  });

  it('answers 400 to a new password outside the password policy', async () => {
    const { call } = await setup();

    const response = await call('changePassword', { currentPassword: 'ada-password', newPassword: 'short' });

    expect(response.status).toBe(400);
  });
});
