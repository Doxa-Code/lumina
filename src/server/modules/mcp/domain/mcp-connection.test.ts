import { describe, expect, it } from 'vitest';
import { McpConnection } from './mcp-connection.js';
import { McpScopes } from './mcp-scopes.js';

const AT = new Date('2026-12-09T12:00:00Z');
const later = (ms: number) => new Date(AT.getTime() + ms);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const open = () =>
  McpConnection.open({ id: 'k1', clientId: 'c1', userId: 'u1', scopes: McpScopes.of(['read', 'write']), tokens: { accessTokenHash: 'a1', refreshTokenHash: 'r1' }, now: AT });

describe('McpConnection', () => {
  it('opens with an access token for 1 hour and a refresh token for 30 days', () => {
    expect(open().snapshot()).toEqual({
      id: 'k1',
      clientId: 'c1',
      userId: 'u1',
      scopes: ['read', 'write'],
      accessTokenHash: 'a1',
      accessTokenExpiresAt: later(HOUR),
      refreshTokenHash: 'r1',
      refreshTokenExpiresAt: later(30 * DAY),
      createdAt: AT,
      lastUsedAt: null,
    });
  });

  it('accepts its access token until it expires', () => {
    expect(open().authenticate(later(HOUR - 1)).ok).toBe(true);
    const expired = open().authenticate(later(HOUR));
    expect(!expired.ok && expired.error.code).toBe('OAUTH_ACCESS_TOKEN_INVALID');
  });

  it('is refreshed by its own client before the refresh token expires, with new tokens and new expirations', () => {
    const connection = open();
    expect(connection.refresh('c1', { accessTokenHash: 'a2', refreshTokenHash: 'r2' }, later(DAY)).ok).toBe(true);
    expect(connection.snapshot()).toMatchObject({
      accessTokenHash: 'a2',
      accessTokenExpiresAt: later(DAY + HOUR),
      refreshTokenHash: 'r2',
      refreshTokenExpiresAt: later(31 * DAY),
    });
  });

  it('refuses a refresh by another client or after the refresh token expired', () => {
    for (const [clientId, at] of [['c2', later(DAY)], ['c1', later(30 * DAY)]] as const) {
      const refreshed = open().refresh(clientId, { accessTokenHash: 'a2', refreshTokenHash: 'r2' }, at);
      expect(!refreshed.ok && refreshed.error.code).toBe('OAUTH_GRANT_INVALID');
    }
  });

  it('notes when it was used, at most once a minute, so a busy session does not write on every request', () => {
    const connection = open();
    expect(connection.markUsed(later(MINUTE))).toBe(true);
    expect(connection.markUsed(later(MINUTE + 30_000))).toBe(false);
    expect(connection.markUsed(later(2 * MINUTE))).toBe(true);
    expect(connection.snapshot().lastUsedAt).toEqual(later(2 * MINUTE));
  });
});
