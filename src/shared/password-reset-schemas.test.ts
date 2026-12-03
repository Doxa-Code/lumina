import { describe, expect, it } from 'vitest';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './password-policy.js';
import { completePasswordResetSchema, requestPasswordResetSchema } from './password-reset-schemas.js';

describe('requestPasswordResetSchema', () => {
  it('accepts an email and drops the spaces around it', () => {
    expect(requestPasswordResetSchema.parse({ email: '  ada@example.com ' })).toEqual({ email: 'ada@example.com' });
  });

  it.each(['', 'ada', 'ada@example', `${'a'.repeat(250)}@example.com`])('rejects "%s" as an email', (email) => {
    expect(requestPasswordResetSchema.safeParse({ email }).success).toBe(false);
  });
});

describe('completePasswordResetSchema', () => {
  const token = 'q1w2-e3_r4';

  it('accepts a new password of 8 to 72 characters', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8);
    expect(PASSWORD_MAX_LENGTH).toBe(72);
    expect(completePasswordResetSchema.safeParse({ token, newPassword: 'a'.repeat(8) }).success).toBe(true);
    expect(completePasswordResetSchema.safeParse({ token, newPassword: 'a'.repeat(72) }).success).toBe(true);
  });

  it('keeps the spaces of the new password: they are part of it', () => {
    expect(completePasswordResetSchema.parse({ token, newPassword: ' pass word ' }).newPassword).toBe(' pass word ');
  });

  it('rejects a new password shorter than 8 or longer than 72 characters', () => {
    expect(completePasswordResetSchema.safeParse({ token, newPassword: 'a'.repeat(7) }).success).toBe(false);
    expect(completePasswordResetSchema.safeParse({ token, newPassword: 'a'.repeat(73) }).success).toBe(false);
  });

  it('rejects a missing token and a token longer than any the server issues', () => {
    expect(completePasswordResetSchema.safeParse({ token: '', newPassword: 'a-new-password' }).success).toBe(false);
    expect(completePasswordResetSchema.safeParse({ token: 'a'.repeat(129), newPassword: 'a-new-password' }).success).toBe(false);
  });
});
