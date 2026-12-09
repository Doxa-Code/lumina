import { describe, expect, it } from 'vitest';
import { OAuthClient, type OAuthClientMetadata } from './oauth-client.js';

const AT = new Date('2026-12-09T12:00:00Z');
const register = (metadata: Partial<OAuthClientMetadata>, secretHash: string | null = 'secret-hash') =>
  OAuthClient.register('c1', { name: 'Claude', redirectUris: ['https://claude.ai/api/mcp/auth_callback'], authentication: 'none', ...metadata }, secretHash, AT);
const registered = (metadata: Partial<OAuthClientMetadata> = {}, secretHash: string | null = 'secret-hash') => {
  const client = register(metadata, secretHash);
  return client.ok ? client.value : expect.fail(`invalid client: ${client.error.message}`);
};

describe('OAuthClient', () => {
  it('registers a public client without keeping a secret', () => {
    const client = registered();
    expect(client.snapshot()).toEqual({
      id: 'c1',
      name: 'Claude',
      redirectUris: ['https://claude.ai/api/mcp/auth_callback'],
      authentication: 'none',
      secretHash: null,
      createdAt: AT,
    });
    expect(client.isConfidential).toBe(false);
  });

  it('keeps the secret of a confidential client', () => {
    const client = registered({ authentication: 'client_secret_post' });
    expect(client.isConfidential).toBe(true);
    expect(client.snapshot().secretHash).toBe('secret-hash');
  });

  it('names a client without a name, and trims the name', () => {
    expect(registered({ name: '  ' }).snapshot().name).toBe('MCP client');
    expect(registered({ name: ' Cursor ' }).snapshot().name).toBe('Cursor');
  });

  it('accepts https, loopback http and private-use schemes as redirect URIs', () => {
    expect(register({ redirectUris: ['http://localhost:6274/callback', 'http://127.0.0.1/cb', 'cursor://anysphere.cursor-mcp/oauth/callback'] }).ok).toBe(true);
  });

  it('refuses redirect URIs that are missing, plain http off loopback, scripts, or carry a fragment', () => {
    for (const redirectUris of [[], ['http://evil.example/cb'], ['javascript:alert(1)'], ['data:text/html,hi'], ['https://a.example/cb#x'], ['not a url']]) {
      const client = register({ redirectUris });
      expect(!client.ok && client.error.code).toBe('OAUTH_CLIENT_METADATA_INVALID');
    }
  });

  it('refuses an authentication method it does not support', () => {
    const client = register({ authentication: 'private_key_jwt' });
    expect(!client.ok && client.error.params).toEqual({ field: 'token_endpoint_auth_method' });
  });

  it('redirects only to a registered URI, exactly as registered', () => {
    const client = registered();
    expect(client.acceptsRedirectUri('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(client.acceptsRedirectUri('https://claude.ai/api/mcp/auth_callback/')).toBe(false);
  });

  it('authenticates a confidential client by its secret, and a public one by its id alone', () => {
    const confidential = registered({ authentication: 'client_secret_basic' });
    expect(confidential.authenticates('secret-hash')).toBe(true);
    expect(confidential.authenticates('other-hash')).toBe(false);
    expect(confidential.authenticates(null)).toBe(false);
    expect(registered().authenticates(null)).toBe(true);
  });
});
