import { describe, expect, it } from 'vitest';
import { Sha256ErrorFingerprints } from './sha256-error-fingerprints.js';

describe('SHA-256 error fingerprints', () => {
  it('hashes the signature of the occurrence to 32 hex characters, as the groups already stored were', () => {
    const fingerprint = new Sha256ErrorFingerprints().of({ serviceName: 'checkout', type: 'Error', message: 'order 42 failed', occurredAt: new Date() });

    // sha256('checkout:Error:order <NUM> failed'), first 32 characters.
    expect(fingerprint).toMatch(/^[0-9a-f]{32}$/);
    expect(fingerprint).toBe(new Sha256ErrorFingerprints().of({ serviceName: 'checkout', type: 'Error', message: 'order 7 failed', occurredAt: new Date(0) }));
  });
});
