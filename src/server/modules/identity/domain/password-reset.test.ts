import { describe, expect, it } from 'vitest';
import { PASSWORD_RESET_COOLDOWN_SECONDS, PASSWORD_RESET_VALIDITY_MINUTES, PasswordReset } from './password-reset.js';

const REQUESTED_AT = new Date('2026-12-03T10:00:00.000Z');
const minutesLater = (minutes: number) => new Date(REQUESTED_AT.getTime() + minutes * 60_000);
const secondsLater = (seconds: number) => new Date(REQUESTED_AT.getTime() + seconds * 1000);

describe('PasswordReset', () => {
  it('is valid for 60 minutes after it is requested', () => {
    const reset = PasswordReset.request('token-hash', REQUESTED_AT);

    expect(PASSWORD_RESET_VALIDITY_MINUTES).toBe(60);
    expect(reset.requestedAt).toEqual(REQUESTED_AT);
    expect(reset.expiresAt).toEqual(minutesLater(60));
    expect(reset.isExpired(minutesLater(59))).toBe(false);
  });

  it('expires exactly at the end of its validity', () => {
    const reset = PasswordReset.request('token-hash', REQUESTED_AT);

    expect(reset.isExpired(minutesLater(60))).toBe(true);
    expect(reset.isExpired(minutesLater(61))).toBe(true);
  });

  it('matches only the hash of the token it was requested with', () => {
    const reset = PasswordReset.request('token-hash', REQUESTED_AT);

    expect(reset.matches('token-hash')).toBe(true);
    expect(reset.matches('another-hash')).toBe(false);
  });

  it('asks to wait 60 seconds before another reset is requested', () => {
    const reset = PasswordReset.request('token-hash', REQUESTED_AT);

    expect(PASSWORD_RESET_COOLDOWN_SECONDS).toBe(60);
    expect(reset.secondsUntilNextRequest(REQUESTED_AT)).toBe(60);
    expect(reset.secondsUntilNextRequest(secondsLater(45))).toBe(15);
    expect(reset.secondsUntilNextRequest(secondsLater(59.5))).toBe(1);
  });

  it('allows another request once the cooldown is over', () => {
    const reset = PasswordReset.request('token-hash', REQUESTED_AT);

    expect(reset.secondsUntilNextRequest(secondsLater(60))).toBe(0);
    expect(reset.secondsUntilNextRequest(minutesLater(30))).toBe(0);
  });

  it('restores a stored reset with its original dates', () => {
    const reset = PasswordReset.restore({ tokenHash: 'token-hash', requestedAt: REQUESTED_AT, expiresAt: minutesLater(60) });

    expect(reset.equals(PasswordReset.request('token-hash', REQUESTED_AT))).toBe(true);
  });
});
