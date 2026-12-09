import { describe, expect, it } from 'vitest';
import { CryptoTokenSecrets } from './crypto-token-secrets.js';

const secrets = new CryptoTokenSecrets();

describe('CryptoTokenSecrets', () => {
  it('generates 256-bit url-safe secrets, never twice the same', () => {
    const first = secrets.generate();
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(secrets.generate()).not.toBe(first);
  });

  it('hashes with SHA-256 as 64 hex characters', () => {
    expect(secrets.hash('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('computes the PKCE S256 challenge of RFC 7636', () => {
    expect(secrets.pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});
