import { describe, expect, it } from 'vitest';
import { linkWasRejected, validateNewPassword, validatePasswordResetRequest } from './password-reset-form';

const serverError = (code: string) => ({ data: { appError: { code } } });

describe('password reset request form', () => {
  it('accepts an email address and tidies it up', () => {
    expect(validatePasswordResetRequest({ email: '  ana@example.com ' })).toEqual({ ok: true, value: { email: 'ana@example.com' } });
  });

  it.each(['', '   ', 'ana', 'ana@', 'ana@example', '@example.com'])('asks for a valid email address instead of "%s"', (email) => {
    expect(validatePasswordResetRequest({ email })).toEqual({ ok: false, error: { email: 'Enter a valid email address.' } });
  });
});

describe('new password form', () => {
  it('accepts a password typed the same way twice', () => {
    expect(validateNewPassword({ newPassword: 'correct horse', confirmation: 'correct horse' })).toEqual({ ok: true, value: 'correct horse' });
  });

  it('accepts the shortest and the longest password', () => {
    const shortest = 'a'.repeat(8);
    const longest = 'a'.repeat(72);

    expect(validateNewPassword({ newPassword: shortest, confirmation: shortest })).toEqual({ ok: true, value: shortest });
    expect(validateNewPassword({ newPassword: longest, confirmation: longest })).toEqual({ ok: true, value: longest });
  });

  it('keeps the spaces of the password', () => {
    expect(validateNewPassword({ newPassword: ' spaced out ', confirmation: ' spaced out ' })).toEqual({ ok: true, value: ' spaced out ' });
  });

  it('refuses a password shorter than 8 characters', () => {
    expect(validateNewPassword({ newPassword: 'short12', confirmation: 'short12' })).toEqual({
      ok: false,
      error: { newPassword: 'Use at least 8 characters.' },
    });
  });

  it('refuses a password longer than 72 characters', () => {
    const tooLong = 'a'.repeat(73);

    expect(validateNewPassword({ newPassword: tooLong, confirmation: tooLong })).toEqual({
      ok: false,
      error: { newPassword: 'Use at most 72 characters.' },
    });
  });

  it('refuses a confirmation that differs from the password', () => {
    expect(validateNewPassword({ newPassword: 'correct horse', confirmation: 'correct house' })).toEqual({
      ok: false,
      error: { confirmation: 'The passwords do not match.' },
    });
  });

  it('points out the short password and the different confirmation together', () => {
    expect(validateNewPassword({ newPassword: 'short', confirmation: '' })).toEqual({
      ok: false,
      error: { newPassword: 'Use at least 8 characters.', confirmation: 'The passwords do not match.' },
    });
  });
});

describe('rejected password reset link', () => {
  it.each(['PASSWORD_RESET_TOKEN_INVALID', 'PASSWORD_RESET_TOKEN_EXPIRED'])('is rejected when the server answers %s', (code) => {
    expect(linkWasRejected(serverError(code))).toBe(true);
  });

  it('is not rejected by an error that has nothing to do with the link', () => {
    expect(linkWasRejected(serverError('UNEXPECTED_ERROR'))).toBe(false);
    expect(linkWasRejected({})).toBe(false);
  });

  it('is not rejected while there is no error', () => {
    expect(linkWasRejected(null)).toBe(false);
  });
});
