import { describe, expect, it } from 'vitest';
import { CryptoPasswordResetTokens } from './crypto-password-reset-tokens.js';

describe('CryptoPasswordResetTokens', () => {
  const tokens = new CryptoPasswordResetTokens();

  it('issues a token of 256 random bits, safe to put in a link', () => {
    expect(tokens.issue().token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('issues a different token each time', () => {
    const issued = new Set(Array.from({ length: 50 }, () => tokens.issue().token));

    expect(issued.size).toBe(50);
  });

  it('hashes a token with SHA-256, in 64 hexadecimal characters', () => {
    expect(tokens.hashOf('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('issues the token together with its own hash, which is not the token', () => {
    const issued = tokens.issue();

    expect(issued.tokenHash).toBe(tokens.hashOf(issued.token));
    expect(issued.tokenHash).not.toContain(issued.token);
  });
});
