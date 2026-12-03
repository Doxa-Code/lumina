import { describe, expect, it } from 'vitest';
import { ConsolePasswordResetMailer } from './console-password-reset-mailer.js';

describe('ConsolePasswordResetMailer', () => {
  it('writes the link that completes the reset to the log instead of sending the email', async () => {
    const lines: string[] = [];
    const mailer = new ConsolePasswordResetMailer('http://localhost:3000', (line) => lines.push(line));

    const result = await mailer.send({ to: 'ada@example.com', recipientName: 'Ada Lovelace', token: 'q1w2-e3_r4' });

    expect(result).toEqual({ ok: true, value: undefined });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('ada@example.com');
    expect(lines[0]).toContain('http://localhost:3000/password-reset/complete?token=q1w2-e3_r4');
  });
});
