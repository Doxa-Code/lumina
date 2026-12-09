import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { describe, expect, it } from 'vitest';
import { left, right } from '../../../../../../shared/either.js';
import { createAdapters, createContainer } from '../../../../../container.js';
import type { Database } from '../../../../../kernel/infra/db/client.js';
import type { TelemetryDatabase } from '../../../../../kernel/infra/db/telemetry-database.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { type PasswordResetEmail, PasswordResetEmailNotSentError } from '../../../application/usecases/password-reset-mailer.js';
import { Email } from '../../../domain/email.js';
import { User } from '../../../domain/user.js';
import { InMemoryUserRepository } from '../../db/in-memory-user-repository.js';
import { CryptoPasswordResetTokens } from '../auth/crypto-password-reset-tokens.js';
import { createPasswordResetRouter } from './password-reset-router.js';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const ADA = Email.restore('ada@example.com');

/** The password reset procedures over HTTP, as the client calls them, with everything else in memory. */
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

  const sent: PasswordResetEmail[] = [];
  const delivery = { fails: false };
  let now = NOW;
  // The real adapters, with the ones password reset uses swapped for fakes: the test keeps up as other modules add theirs.
  const container = createContainer({
    ...createAdapters({} as Database, {} as TelemetryDatabase, { production: false, appUrl: 'http://localhost:3000', resend: null }),
    users,
    passwordHasher: {
      hash: async (password) => `hashed(${password})`,
      verify: async (password, passwordHash) => passwordHash === `hashed(${password})`,
    },
    passwordResetTokens: new CryptoPasswordResetTokens(),
    passwordResetMailer: {
      send: async (email) => {
        if (delivery.fails) return left(new PasswordResetEmailNotSentError());
        sent.push(email);
        return right();
      },
    },
    clock: { now: () => now },
  });
  const appRouter = router({ passwordReset: createPasswordResetRouter(container) });

  const call = async (procedure: 'request' | 'complete', input: unknown, ip: string | null = '203.0.113.7') => {
    const response = await fetchRequestHandler({
      endpoint: '/api/trpc',
      req: new Request(`http://tracklime.test/api/trpc/passwordReset.${procedure}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(superjson.serialize(input)),
      }),
      router: appRouter,
      createContext: () => ({ req: { ip: ip ?? undefined } as never, res: {} as never }),
    });
    const body = await response.json();
    // The request procedure answers before it stores the reset and sends the email: let that work finish.
    await new Promise((resolve) => setTimeout(resolve, 0));
    return { status: response.status, body, appError: body.error?.json?.data?.appError ?? null };
  };

  const waitMinutes = (minutes: number) => {
    now = new Date(now.getTime() + minutes * 60_000);
  };
  const passwordHashOfAda = async () => (await users.findByEmail(ADA))?.passwordHash;

  return { call, sent, delivery, waitMinutes, passwordHashOfAda };
}

describe('passwordReset.request', () => {
  it('emails the token to the user and answers 200', async () => {
    const { call, sent } = await setup();

    const answer = await call('request', { email: 'Ada@Example.com' });

    expect(answer.status).toBe(200);
    expect(sent.map((email) => email.to)).toEqual(['ada@example.com']);
    expect(JSON.stringify(answer.body)).not.toContain(sent[0]?.token);
  });

  it('answers exactly the same for an email nobody has, and sends nothing', async () => {
    const known = await setup();
    const unknown = await setup();

    const knownAnswer = await known.call('request', { email: 'ada@example.com' });
    const unknownAnswer = await unknown.call('request', { email: 'nobody@example.com' });

    expect(unknownAnswer.status).toBe(200);
    expect(unknownAnswer.body).toEqual(knownAnswer.body);
    expect(unknown.sent).toEqual([]);
  });

  it('refuses an input that is not an email with 400', async () => {
    const { call, sent } = await setup();

    const answer = await call('request', { email: 'ada' });

    expect(answer.status).toBe(400);
    expect(sent).toEqual([]);
  });

  it('answers 200 when the email cannot be sent, as it does for an email without account', async () => {
    const { call, delivery } = await setup();
    delivery.fails = true;

    const withAccount = await call('request', { email: 'ada@example.com' });
    const withoutAccount = await call('request', { email: 'nobody@example.com' });

    expect(withAccount.status).toBe(200);
    expect(withoutAccount.status).toBe(200);
  });
});

describe('passwordReset.request from one address', () => {
  it('answers 429 after 10 requests in 15 minutes, and counts each address on its own', async () => {
    const { call, waitMinutes } = await setup();
    for (let request = 0; request < 10; request += 1) {
      expect((await call('request', { email: `someone-${request}@example.com` })).status).toBe(200);
    }

    const tooMany = await call('request', { email: 'ada@example.com' });

    expect(tooMany.status).toBe(429);
    expect(tooMany.appError).toEqual({ code: 'TOO_MANY_PASSWORD_RESET_REQUESTS', kind: 'RATE_LIMITED', params: { retryAfterSeconds: 900 } });
    expect((await call('request', { email: 'ada@example.com' }, '198.51.100.4')).status).toBe(200);
    waitMinutes(15);
    expect((await call('request', { email: 'ada@example.com' })).status).toBe(200);
  });

  it('does not limit a request whose address is unknown, instead of counting every such request together', async () => {
    const { call } = await setup();

    const statuses = [];
    for (let request = 0; request < 11; request += 1) {
      statuses.push((await call('request', { email: `someone-${request}@example.com` }, null)).status);
    }

    expect(statuses.every((status) => status === 200)).toBe(true);
  });
});

describe('passwordReset.complete', () => {
  it('replaces the password with the token received by email, only once', async () => {
    const { call, sent, passwordHashOfAda } = await setup();
    await call('request', { email: 'ada@example.com' });
    const token = sent[0]?.token;

    const answer = await call('complete', { token, newPassword: 'a-new-password' });

    expect(answer.status).toBe(200);
    expect(await passwordHashOfAda()).toBe('hashed(a-new-password)');

    const again = await call('complete', { token, newPassword: 'another-password' });

    expect(again.status).toBe(422);
    expect(again.appError).toEqual({ code: 'PASSWORD_RESET_TOKEN_INVALID', kind: 'BUSINESS_RULE', params: {} });
    expect(await passwordHashOfAda()).toBe('hashed(a-new-password)');
  });

  it('answers 422 with PASSWORD_RESET_TOKEN_INVALID to a token nobody received', async () => {
    const { call, passwordHashOfAda } = await setup();
    await call('request', { email: 'ada@example.com' });

    const answer = await call('complete', { token: 'a-guess', newPassword: 'a-new-password' });

    expect(answer.status).toBe(422);
    expect(answer.appError).toEqual({ code: 'PASSWORD_RESET_TOKEN_INVALID', kind: 'BUSINESS_RULE', params: {} });
    expect(await passwordHashOfAda()).toBe('old-password-hash');
  });

  it('answers 422 with PASSWORD_RESET_TOKEN_EXPIRED 60 minutes after the request', async () => {
    const { call, sent, waitMinutes, passwordHashOfAda } = await setup();
    await call('request', { email: 'ada@example.com' });
    waitMinutes(60);

    const answer = await call('complete', { token: sent[0]?.token, newPassword: 'a-new-password' });

    expect(answer.status).toBe(422);
    expect(answer.appError).toEqual({ code: 'PASSWORD_RESET_TOKEN_EXPIRED', kind: 'BUSINESS_RULE', params: {} });
    expect(await passwordHashOfAda()).toBe('old-password-hash');
  });

  it('refuses a new password shorter than 8 characters with 400, and the token stays good', async () => {
    const { call, sent, passwordHashOfAda } = await setup();
    await call('request', { email: 'ada@example.com' });
    const token = sent[0]?.token;

    const tooShort = await call('complete', { token, newPassword: '1234567' });

    expect(tooShort.status).toBe(400);
    expect(await passwordHashOfAda()).toBe('old-password-hash');
    expect((await call('complete', { token, newPassword: '12345678' })).status).toBe(200);
  });
});
