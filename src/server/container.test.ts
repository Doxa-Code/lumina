import { describe, expect, it } from 'vitest';
import { createAdapters, createContainer } from './container.js';
import type { Database } from './kernel/infra/db/client.js';
import type { Env } from './kernel/infra/drivers/env/env.js';
import { CompletePasswordReset } from './modules/identity/application/usecases/complete-password-reset.js';
import { RequestPasswordReset } from './modules/identity/application/usecases/request-password-reset.js';
import { DrizzleUserRepository } from './modules/identity/infra/db/drizzle-user-repository.js';
import { BcryptPasswordHasher } from './modules/identity/infra/drivers/auth/bcrypt-password-hasher.js';
import { CryptoPasswordResetTokens } from './modules/identity/infra/drivers/auth/crypto-password-reset-tokens.js';
import { SystemClock } from './modules/identity/infra/drivers/clock/system-clock.js';
import { ConsolePasswordResetMailer } from './modules/identity/infra/drivers/email/console-password-reset-mailer.js';
import { ResendPasswordResetMailer } from './modules/identity/infra/drivers/email/resend-password-reset-mailer.js';
import { UnavailablePasswordResetMailer } from './modules/identity/infra/drivers/email/unavailable-password-reset-mailer.js';

/** The adapters are only built here, never used, so no connection is needed. */
const database = {} as Database;
const RESEND = { apiKey: 're_123', fromEmail: 'no-reply@tracklime.example.com' };
const mailerFor = (env: Env) => createAdapters(database, env).passwordResetMailer;

describe('createAdapters', () => {
  it('stores users in Postgres, hashes passwords with bcrypt, issues random tokens and reads the system clock', () => {
    const adapters = createAdapters(database, { production: false, appUrl: 'http://localhost:3000', resend: null });

    expect(adapters.users).toBeInstanceOf(DrizzleUserRepository);
    expect(adapters.passwordHasher).toBeInstanceOf(BcryptPasswordHasher);
    expect(adapters.passwordResetTokens).toBeInstanceOf(CryptoPasswordResetTokens);
    expect(adapters.clock).toBeInstanceOf(SystemClock);
  });

  it('sends the password reset email through Resend when the app address and the email settings are set', () => {
    expect(mailerFor({ production: true, appUrl: 'https://tracklime.example.com', resend: RESEND })).toBeInstanceOf(
      ResendPasswordResetMailer,
    );
    expect(mailerFor({ production: false, appUrl: 'http://localhost:3000', resend: RESEND })).toBeInstanceOf(
      ResendPasswordResetMailer,
    );
  });

  it('writes the password reset link to the server log in development without email settings', () => {
    expect(mailerFor({ production: false, appUrl: 'http://localhost:3000', resend: null })).toBeInstanceOf(
      ConsolePasswordResetMailer,
    );
  });

  it('sends no password reset email in production without the app address or without the email settings', () => {
    expect(mailerFor({ production: true, appUrl: null, resend: RESEND })).toBeInstanceOf(UnavailablePasswordResetMailer);
    expect(mailerFor({ production: true, appUrl: 'https://tracklime.example.com', resend: null })).toBeInstanceOf(
      UnavailablePasswordResetMailer,
    );
  });
});

describe('createContainer', () => {
  it('builds the password reset use cases on the adapters it receives', () => {
    const container = createContainer(createAdapters(database, { production: false, appUrl: 'http://localhost:3000', resend: null }));

    expect(container.requestPasswordReset).toBeInstanceOf(RequestPasswordReset);
    expect(container.completePasswordReset).toBeInstanceOf(CompletePasswordReset);
  });
});
