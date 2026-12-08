import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

describe('loadEnv', () => {
  it('reads the public address of the app and the email settings', () => {
    const env = loadEnv({
      NODE_ENV: 'production',
      APP_URL: 'https://tracklime.example.com',
      RESEND_API_KEY: 're_123',
      RESEND_FROM_EMAIL: 'no-reply@tracklime.example.com',
    });

    expect(env).toEqual({
      ok: true,
      value: {
        production: true,
        appUrl: 'https://tracklime.example.com',
        resend: { apiKey: 're_123', fromEmail: 'no-reply@tracklime.example.com' },
      },
    });
  });

  it('uses the local address of the server as the address of the app outside production', () => {
    expect(loadEnv({ NODE_ENV: 'development', PORT: '4000' })).toMatchObject({
      ok: true,
      value: { production: false, appUrl: 'http://localhost:4000' },
    });
    expect(loadEnv({})).toMatchObject({ ok: true, value: { production: false, appUrl: 'http://localhost:3000' } });
  });

  it('leaves production without an address of the app when APP_URL is not set', () => {
    expect(loadEnv({ NODE_ENV: 'production', PORT: '3000' })).toMatchObject({
      ok: true,
      value: { production: true, appUrl: null },
    });
  });

  it('has email settings only when RESEND_API_KEY and RESEND_FROM_EMAIL are both set', () => {
    expect(loadEnv({ RESEND_API_KEY: 're_123' })).toMatchObject({ ok: true, value: { resend: null } });
    expect(loadEnv({ RESEND_FROM_EMAIL: 'no-reply@tracklime.example.com' })).toMatchObject({ ok: true, value: { resend: null } });
  });

  it('takes an empty variable as not set', () => {
    expect(loadEnv({ NODE_ENV: 'production', APP_URL: '', RESEND_API_KEY: ' ', RESEND_FROM_EMAIL: '' })).toEqual({
      ok: true,
      value: { production: true, appUrl: null, resend: null },
    });
  });

  it('rejects values that cannot work, naming the variables but never showing their values', () => {
    const env = loadEnv({ APP_URL: 'tracklime.example.com', RESEND_FROM_EMAIL: 'Tracklime <no-reply>', PORT: 'http' });

    expect(env).toMatchObject({
      ok: false,
      error: {
        kind: 'VALIDATION',
        code: 'ENVIRONMENT_INVALID',
        message: 'Invalid environment variables: PORT, APP_URL, RESEND_FROM_EMAIL.',
      },
    });
  });

  it('takes a RESEND_FROM_EMAIL with the name of the sender, as Resend accepts it', () => {
    for (const fromEmail of ['Fernando do Tracklime<tracklime@doxacode.com.br>', 'Tracklime <no-reply@tracklime.example.com>']) {
      expect(loadEnv({ RESEND_API_KEY: 're_123', RESEND_FROM_EMAIL: fromEmail })).toMatchObject({
        ok: true,
        value: { resend: { apiKey: 're_123', fromEmail } },
      });
    }
  });

  it('rejects a RESEND_FROM_EMAIL whose address is not an email', () => {
    expect(loadEnv({ RESEND_FROM_EMAIL: 'Tracklime <tracklime.example.com>' })).toMatchObject({
      ok: false,
      error: { message: 'Invalid environment variables: RESEND_FROM_EMAIL.' },
    });
  });

  it('rejects an APP_URL that is not an http or https address', () => {
    expect(loadEnv({ APP_URL: 'ftp://tracklime.example.com' })).toMatchObject({
      ok: false,
      error: { message: 'Invalid environment variables: APP_URL.' },
    });
  });
});
