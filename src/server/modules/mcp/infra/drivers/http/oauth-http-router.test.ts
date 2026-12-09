import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { ApproveAuthorization } from '../../../application/usecases/authorize-mcp-client.js';
import { ExchangeAuthorizationCode, RefreshMcpTokens } from '../../../application/usecases/issue-mcp-tokens.js';
import type { TokenSecrets } from '../../../application/usecases/mcp-ports.js';
import { RegisterOAuthClient } from '../../../application/usecases/register-oauth-client.js';
import { InMemoryAuthorizationCodeRepository, InMemoryMcpConnectionRepository, InMemoryOAuthClientRepository } from '../../db/in-memory-mcp-repositories.js';
import { createOAuthHttpRouter } from './oauth-http-router.js';

const APP_URL = 'https://tracklime.test';
const REDIRECT_URI = 'https://claude.ai/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(43);
const servers: Array<{ close: () => void }> = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

function setup() {
  let next = 0;
  const secrets: TokenSecrets = { generate: () => `secret-${++next}`, hash: (secret) => `hash(${secret})`, pkceChallenge: (verifier) => `challenge(${verifier})`.padEnd(43, '.') };
  let nextId = 0;
  const ids = { next: () => `id-${++nextId}` };
  const clock = { now: () => new Date('2026-12-09T12:00:00Z') };
  const clients = new InMemoryOAuthClientRepository();
  const codes = new InMemoryAuthorizationCodeRepository();
  const connections = new InMemoryMcpConnectionRepository(clients);
  const app = express();
  app.use(express.json());
  app.use(
    createOAuthHttpRouter({
      appUrl: APP_URL,
      registerOAuthClient: new RegisterOAuthClient(clients, secrets, ids, clock),
      exchangeAuthorizationCode: new ExchangeAuthorizationCode(clients, codes, connections, secrets, ids, clock),
      refreshMcpTokens: new RefreshMcpTokens(clients, connections, secrets, clock),
    }),
  );
  /** Stands for the app that serves the consent page after the router. */
  const serveConsentPage = () => app.get('/oauth/authorize', (_req, res) => res.json({ page: 'consent' }));
  const server = app.listen(0);
  servers.push(server);
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const approve = new ApproveAuthorization(clients, codes, secrets, clock);

  const request = async (path: string, init?: RequestInit) => {
    const response = await fetch(`${base}${path}`, init);
    return { status: response.status, headers: response.headers, body: (await response.json()) as Record<string, unknown> };
  };
  const register = (metadata: Record<string, unknown>) =>
    request('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(metadata) });
  const token = (form: Record<string, string>, headers: Record<string, string> = {}) =>
    request('/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(form).toString() });
  /** Ada approves the client: the code that goes back to it. */
  const codeFor = async (clientId: string) => {
    const answer = await approve.execute({
      userId: 'ada',
      request: { clientId, redirectUri: REDIRECT_URI, responseType: 'code', codeChallenge: secrets.pkceChallenge(VERIFIER), codeChallengeMethod: 'S256', scope: null, state: null },
      grantedScopes: ['read', 'write'],
    });
    return answer.ok ? new URL(answer.value.redirectTo).searchParams.get('code')! : expect.fail('not approved');
  };
  return { request, register, token, codeFor, serveConsentPage };
}

describe('OAuth discovery', () => {
  it('describes the authorization server (RFC 8414)', async () => {
    const { body } = await setup().request('/.well-known/oauth-authorization-server');
    expect(body).toMatchObject({
      issuer: APP_URL,
      authorization_endpoint: `${APP_URL}/oauth/authorize`,
      token_endpoint: `${APP_URL}/oauth/token`,
      registration_endpoint: `${APP_URL}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['read', 'write'],
    });
  });

  it('describes the MCP server as a protected resource (RFC 9728), at the root and at its path', async () => {
    const app = setup();
    for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
      expect((await app.request(path)).body).toMatchObject({ resource: `${APP_URL}/mcp`, authorization_servers: [APP_URL], scopes_supported: ['read', 'write'] });
    }
  });
});

describe('GET /oauth/authorize', () => {
  it('lets no other site frame the consent screen', async () => {
    const app = setup();
    app.serveConsentPage();
    const answer = await app.request('/oauth/authorize?client_id=c1');
    expect(answer.headers.get('x-frame-options')).toBe('DENY');
    expect(answer.headers.get('content-security-policy')).toBe("frame-ancestors 'none'");
    expect(answer.body).toEqual({ page: 'consent' });
  });
});

describe('POST /oauth/register', () => {
  it('registers a public client', async () => {
    const answer = await setup().register({ client_name: 'Claude', redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: 'none' });
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({ client_id: 'id-1', client_name: 'Claude', redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'] });
    expect(answer.body).not.toHaveProperty('client_secret');
  });

  it('hands a confidential client its secret, which never expires', async () => {
    const answer = await setup().register({ redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: 'client_secret_post' });
    expect(answer.body).toMatchObject({ client_secret: 'secret-1', client_secret_expires_at: 0 });
  });

  it('answers the RFC 7591 errors', async () => {
    const app = setup();
    expect(await app.register({ redirect_uris: ['http://evil.example/cb'] })).toMatchObject({ status: 400, body: { error: 'invalid_redirect_uri' } });
    expect(await app.register({ redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: 'private_key_jwt' })).toMatchObject({ status: 400, body: { error: 'invalid_client_metadata' } });
    expect(await app.register({ client_name: 'no uris' })).toMatchObject({ status: 400, body: { error: 'invalid_redirect_uri' } });
  });
});

describe('POST /oauth/token', () => {
  it('exchanges a code for tokens, without letting anyone cache them', async () => {
    const app = setup();
    const clientId = String((await app.register({ redirect_uris: [REDIRECT_URI] })).body.client_id);
    const code = await app.codeFor(clientId);
    const answer = await app.token({ grant_type: 'authorization_code', code, code_verifier: VERIFIER, redirect_uri: REDIRECT_URI, client_id: clientId });

    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(answer.body).toEqual({ access_token: 'secret-2', token_type: 'Bearer', expires_in: 3600, refresh_token: 'secret-3', scope: 'read write' });
  });

  it('refreshes the tokens of a confidential client that authenticates with HTTP Basic', async () => {
    const app = setup();
    const registered = (await app.register({ redirect_uris: [REDIRECT_URI], token_endpoint_auth_method: 'client_secret_basic' })).body;
    const basic = { authorization: `Basic ${Buffer.from(`${registered.client_id}:${registered.client_secret}`).toString('base64')}` };
    const code = await app.codeFor(String(registered.client_id));
    const tokens = (await app.token({ grant_type: 'authorization_code', code, code_verifier: VERIFIER, redirect_uri: REDIRECT_URI }, basic)).body;

    const refreshed = await app.token({ grant_type: 'refresh_token', refresh_token: String(tokens.refresh_token) }, basic);
    expect(refreshed).toMatchObject({ status: 200, body: { token_type: 'Bearer', scope: 'read write' } });
    expect(refreshed.body.refresh_token).not.toBe(tokens.refresh_token);
  });

  it('answers the RFC 6749 errors', async () => {
    const app = setup();
    const clientId = String((await app.register({ redirect_uris: [REDIRECT_URI] })).body.client_id);
    expect(await app.token({ grant_type: 'password', client_id: clientId })).toMatchObject({ status: 400, body: { error: 'unsupported_grant_type' } });
    expect(await app.token({ grant_type: 'authorization_code', client_id: clientId })).toMatchObject({ status: 400, body: { error: 'invalid_request' } });
    expect(await app.token({ grant_type: 'authorization_code', code: 'nope', code_verifier: VERIFIER, redirect_uri: REDIRECT_URI, client_id: clientId })).toMatchObject({
      status: 400,
      body: { error: 'invalid_grant' },
    });
    const unknownClient = await app.token({ grant_type: 'refresh_token', refresh_token: 'x', client_id: 'nobody' });
    expect(unknownClient).toMatchObject({ status: 401, body: { error: 'invalid_client' } });
    expect(unknownClient.headers.get('www-authenticate')).toBe('Basic realm="tracklime"');
  });
});
