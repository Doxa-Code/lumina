import { describe, expect, it } from 'vitest';
import { type ResendEmails, ResendPasswordResetMailer } from './resend-password-reset-mailer.js';

type SentPayload = Parameters<ResendEmails['send']>[0];

const EMAIL = { to: 'ada@example.com', recipientName: 'Ada Lovelace', token: 'q1w2-e3_r4' };
const LINK = 'https://tracklime.example.com/password-reset/complete?token=q1w2-e3_r4';

function setup(send: (payload: SentPayload) => ReturnType<ResendEmails['send']>, fromEmail = 'no-reply@tracklime.example.com') {
  const payloads: SentPayload[] = [];
  const failures: string[] = [];
  const emails: ResendEmails = {
    send: (payload) => {
      payloads.push(payload);
      return send(payload);
    },
  };
  const mailer = new ResendPasswordResetMailer(emails, fromEmail, 'https://tracklime.example.com', (reason) =>
    failures.push(reason),
  );
  return { mailer, payloads, failures };
}

describe('ResendPasswordResetMailer', () => {
  it('sends the email to the user, from the address of Tracklime, with the link that completes the reset', async () => {
    const { mailer, payloads, failures } = setup(async () => ({ error: null }));

    const result = await mailer.send(EMAIL);

    expect(result).toEqual({ ok: true, value: undefined });
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toMatchObject({
      from: 'Tracklime <no-reply@tracklime.example.com>',
      to: 'ada@example.com',
      subject: 'Reset your Tracklime password',
    });
    expect(payloads[0]?.text).toContain(LINK);
    expect(payloads[0]?.html).toContain(`href="${LINK}"`);
    expect(failures).toEqual([]);
  });

  it('keeps the name of the sender when RESEND_FROM_EMAIL already has one', async () => {
    const { mailer, payloads } = setup(async () => ({ error: null }), 'Fernando do Tracklime<tracklime@doxacode.com.br>');

    await mailer.send(EMAIL);

    expect(payloads[0]?.from).toBe('Fernando do Tracklime<tracklime@doxacode.com.br>');
  });

  it('tells that the email was not sent when Resend refuses it, and reports why', async () => {
    const { mailer, failures } = setup(async () => ({ error: { message: 'The tracklime.example.com domain is not verified.' } }));

    const result = await mailer.send(EMAIL);

    expect(result).toMatchObject({ ok: false, error: { kind: 'EXTERNAL_SERVICE', code: 'PASSWORD_RESET_EMAIL_NOT_SENT' } });
    expect(failures).toEqual(['The tracklime.example.com domain is not verified.']);
  });

  it('tells that the email was not sent when Resend cannot be reached, and reports why', async () => {
    const { mailer, failures } = setup(async () => Promise.reject(new Error('fetch failed')));

    const result = await mailer.send(EMAIL);

    expect(result).toMatchObject({ ok: false, error: { kind: 'EXTERNAL_SERVICE', code: 'PASSWORD_RESET_EMAIL_NOT_SENT' } });
    expect(failures).toEqual(['fetch failed']);
  });
});
