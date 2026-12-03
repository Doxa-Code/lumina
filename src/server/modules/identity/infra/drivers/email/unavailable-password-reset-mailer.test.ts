import { describe, expect, it } from 'vitest';
import type { PasswordResetMailer } from '../../../application/usecases/password-reset-mailer.js';
import { UnavailablePasswordResetMailer } from './unavailable-password-reset-mailer.js';

describe('UnavailablePasswordResetMailer', () => {
  it('tells that the email was not sent and reports which settings are missing, without the token', async () => {
    const failures: string[] = [];
    const mailer: PasswordResetMailer = new UnavailablePasswordResetMailer((reason) => failures.push(reason));

    const result = await mailer.send({ to: 'ada@example.com', recipientName: 'Ada Lovelace', token: 'q1w2-e3_r4' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'EXTERNAL_SERVICE', code: 'PASSWORD_RESET_EMAIL_NOT_SENT' } });
    expect(failures).toEqual(['APP_URL, RESEND_API_KEY and RESEND_FROM_EMAIL are not all set']);
    expect(failures.join()).not.toContain('q1w2-e3_r4');
  });
});
