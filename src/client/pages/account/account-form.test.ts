import { describe, expect, it } from 'vitest';
import { emailChanged, fieldErrorsOf, validatePasswordChange, validateProfile } from './account-form';

const serverError = (code: string) => ({ data: { appError: { code } } });

describe('profile form', () => {
  it('sends the name and email without the spaces at the ends, and no password when the email stays', () => {
    const result = validateProfile({ name: '  Ada Lovelace ', email: ' ada@example.com ', currentPassword: '' }, 'ada@example.com');

    expect(result).toEqual({ ok: true, value: { name: 'Ada Lovelace', email: 'ada@example.com' } });
  });

  it('asks for the current password when the email changes', () => {
    const result = validateProfile({ name: 'Ada', email: 'ada@lovelace.dev', currentPassword: '' }, 'ada@example.com');

    expect(result).toEqual({ ok: false, error: { currentPassword: 'Enter your current password to change the email.' } });
  });

  it('sends the current password along with a new email', () => {
    const result = validateProfile({ name: 'Ada', email: 'ada@lovelace.dev', currentPassword: 'secret' }, 'ada@example.com');

    expect(result).toEqual({ ok: true, value: { name: 'Ada', email: 'ada@lovelace.dev', currentPassword: 'secret' } });
  });

  it('asks for a name and a valid email', () => {
    const result = validateProfile({ name: '  ', email: 'ada', currentPassword: 'secret' }, 'ada@example.com');

    expect(result).toEqual({
      ok: false,
      error: { name: 'Enter a name of up to 255 characters.', email: 'Enter a valid email address.' },
    });
  });

  it('refuses a name longer than 255 characters', () => {
    const result = validateProfile({ name: 'a'.repeat(256), email: 'ada@example.com', currentPassword: '' }, 'ada@example.com');

    expect(result).toMatchObject({ ok: false, error: { name: 'Enter a name of up to 255 characters.' } });
  });

  it('tells a new email from the same one typed in another case or with spaces', () => {
    expect(emailChanged(' ADA@example.com ', 'ada@example.com')).toBe(false);
    expect(emailChanged('ada@lovelace.dev', 'ada@example.com')).toBe(true);
  });
});

describe('password change form', () => {
  it('sends the current and the new password', () => {
    const result = validatePasswordChange({ currentPassword: 'old secret', newPassword: 'new secret', confirmation: 'new secret' });

    expect(result).toEqual({ ok: true, value: { currentPassword: 'old secret', newPassword: 'new secret' } });
  });

  it('asks for the current password, and checks the new one as the password reset does', () => {
    const result = validatePasswordChange({ currentPassword: '', newPassword: 'short', confirmation: 'other' });

    expect(result).toEqual({
      ok: false,
      error: {
        currentPassword: 'Enter your current password.',
        newPassword: 'Use at least 8 characters.',
        confirmation: 'The passwords do not match.',
      },
    });
  });

  it('refuses a new password equal to the current one', () => {
    const result = validatePasswordChange({ currentPassword: 'same secret', newPassword: 'same secret', confirmation: 'same secret' });

    expect(result).toEqual({ ok: false, error: { newPassword: 'Choose a password different from the current one.' } });
  });
});

describe('errors of the server next to their field', () => {
  it('puts the error of a field under that field', () => {
    expect(fieldErrorsOf(serverError('CURRENT_PASSWORD_INCORRECT'))).toEqual({ currentPassword: 'The current password is not correct.' });
    expect(fieldErrorsOf(serverError('EMAIL_TAKEN'))).toEqual({ email: 'Another account already uses this email.' });
    expect(fieldErrorsOf(serverError('EMAIL_INVALID'))).toEqual({ email: 'Enter a valid email address.' });
    expect(fieldErrorsOf(serverError('USER_NAME_INVALID'))).toEqual({ name: 'Enter a name of up to 255 characters.' });
  });

  it('leaves out an error that belongs to no field', () => {
    expect(fieldErrorsOf(serverError('USER_CHANGED_MEANWHILE'))).toBeNull();
    expect(fieldErrorsOf(null)).toBeNull();
  });
});
