import { describe, expect, it } from 'vitest';
import { AuthorizationCode } from './authorization-code.js';
import { McpScopes } from './mcp-scopes.js';

const AT = new Date('2026-12-09T12:00:00Z');
const minutesLater = (minutes: number) => new Date(AT.getTime() + minutes * 60_000);
const code = () =>
  AuthorizationCode.issue({
    codeHash: 'code-hash',
    clientId: 'c1',
    userId: 'u1',
    redirectUri: 'https://claude.ai/cb',
    codeChallenge: 'challenge',
    scopes: McpScopes.of(['read']),
    now: AT,
  });
const redeem = (overrides: Partial<Parameters<AuthorizationCode['redeem']>[0]> = {}) =>
  code().redeem({ clientId: 'c1', redirectUri: 'https://claude.ai/cb', verifierChallenge: 'challenge', now: minutesLater(1), ...overrides });

describe('AuthorizationCode', () => {
  it('lasts 10 minutes', () => {
    expect(code().snapshot().expiresAt).toEqual(minutesLater(10));
  });

  it('is redeemed by the client it was issued to, with the same redirect URI and the PKCE verifier', () => {
    const redeemed = redeem();
    expect(redeemed.ok && { userId: redeemed.value.userId, scopes: redeemed.value.scopes.list }).toEqual({ userId: 'u1', scopes: ['read'] });
  });

  it('refuses another client, another redirect URI, a wrong verifier and an expired code', () => {
    for (const attempt of [{ clientId: 'c2' }, { redirectUri: 'https://claude.ai/other' }, { verifierChallenge: 'other' }, { now: minutesLater(10) }]) {
      const redeemed = redeem(attempt);
      expect(!redeemed.ok && redeemed.error.code).toBe('OAUTH_GRANT_INVALID');
    }
  });
});
