import { describe, expect, it } from 'vitest';
import { generateToken, sessionIssuedAt, verifyToken } from './jwt.js';

describe('sessionIssuedAt', () => {
  it('reads when the session token was issued, in whole seconds', () => {
    const before = Math.floor(Date.now() / 1000) * 1000;
    const payload = verifyToken(generateToken({ userId: 'user-1' }));

    expect(payload).not.toBeNull();
    const issuedAt = payload ? sessionIssuedAt(payload).getTime() : 0;
    expect(issuedAt).toBeGreaterThanOrEqual(before);
    expect(issuedAt).toBeLessThanOrEqual(Date.now());
  });

  it('treats a token without issue date as the oldest session, so a password change ends it', () => {
    expect(sessionIssuedAt({ userId: 'user-1' })).toEqual(new Date(0));
  });
});
