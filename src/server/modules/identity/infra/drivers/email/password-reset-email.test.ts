import { describe, expect, it } from 'vitest';
import { renderPasswordResetEmail } from './password-reset-email.js';

const LINK = 'https://tracklime.example.com/password-reset/complete?token=q1w2-e3_r4';

describe('renderPasswordResetEmail', () => {
  it('greets the user and brings the link in the HTML and in the plain text', () => {
    const email = renderPasswordResetEmail('Ada Lovelace', LINK);

    expect(email.subject).toBe('Reset your Tracklime password');
    expect(email.text).toContain('Hi Ada Lovelace,');
    expect(email.text).toContain(LINK);
    expect(email.html).toContain('Hi Ada Lovelace,');
    expect(email.html).toContain(`href="${LINK}"`);
  });

  it('tells that the link expires in 60 minutes and works only once', () => {
    const email = renderPasswordResetEmail('Ada Lovelace', LINK);

    expect(email.text).toContain('expires in 60 minutes and can be used only once');
    expect(email.html).toContain('expires in 60 minutes and can be used only once');
  });

  it('tells what happens when the user did not ask for the reset', () => {
    const email = renderPasswordResetEmail('Ada Lovelace', LINK);

    expect(email.text).toContain('If you did not ask for this, ignore this email: your password stays the same.');
    expect(email.html).toContain('If you did not ask for this, ignore this email: your password stays the same.');
  });

  it('escapes the name of the user in the HTML', () => {
    const email = renderPasswordResetEmail('<img src=x onerror="alert(1)"> & Co', LINK);

    expect(email.html).toContain('Hi &lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Co,');
    expect(email.html).not.toContain('<img');
  });
});
