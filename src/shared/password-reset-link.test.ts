import { describe, expect, it } from 'vitest';
import { passwordResetLink } from './password-reset-link.js';

describe('passwordResetLink', () => {
  it('points to the page of the app that completes the reset, with the token in the query string', () => {
    expect(passwordResetLink('https://tracklime.example.com', 'q1w2-e3_r4')).toBe(
      'https://tracklime.example.com/password-reset/complete?token=q1w2-e3_r4',
    );
  });

  it('accepts the address of the app with a trailing slash', () => {
    expect(passwordResetLink('http://localhost:3000/', 'q1w2-e3_r4')).toBe(
      'http://localhost:3000/password-reset/complete?token=q1w2-e3_r4',
    );
  });
});
