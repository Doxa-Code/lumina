import { describe, expect, it } from 'vitest';
import { callProcedure, TEST_MEMBER_CONTEXT } from '../../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { ApproveAuthorization, DenyAuthorization, ReviewAuthorizationRequest } from '../../../application/usecases/authorize-mcp-client.js';
import { ListMcpConnections, RevokeMcpConnection } from '../../../application/usecases/manage-mcp-connections.js';
import { McpConnection } from '../../../domain/mcp-connection.js';
import { McpScopes } from '../../../domain/mcp-scopes.js';
import { OAuthClient } from '../../../domain/oauth-client.js';
import { InMemoryAuthorizationCodeRepository, InMemoryMcpConnectionRepository, InMemoryOAuthClientRepository } from '../../db/in-memory-mcp-repositories.js';
import { createMcpRouter } from './mcp-router.js';

const NOW = new Date('2026-12-09T12:00:00Z');
const REDIRECT_URI = 'https://claude.ai/api/mcp/auth_callback';
const ADA = TEST_MEMBER_CONTEXT.user.id;
const CONNECTION = '6f1d2c3b-0000-4000-8000-0000000000b1';

async function setup() {
  const clients = new InMemoryOAuthClientRepository();
  const codes = new InMemoryAuthorizationCodeRepository();
  const connections = new InMemoryMcpConnectionRepository(clients);
  const registered = OAuthClient.register('c1', { name: 'Claude', redirectUris: [REDIRECT_URI], authentication: 'none' }, null, NOW);
  await clients.save(registered.ok ? registered.value : expect.fail('invalid client'));
  await connections.save(McpConnection.open({ id: CONNECTION, clientId: 'c1', userId: ADA, scopes: McpScopes.of(['read']), tokens: { accessTokenHash: 'a', refreshTokenHash: 'r' }, now: NOW }));
  const secrets = { generate: () => 'the-code', hash: (secret: string) => `hash(${secret})`, pkceChallenge: (verifier: string) => verifier };
  const appRouter = router({
    mcp: createMcpRouter({
      reviewAuthorizationRequest: new ReviewAuthorizationRequest(clients),
      approveAuthorization: new ApproveAuthorization(clients, codes, secrets, { now: () => NOW }),
      denyAuthorization: new DenyAuthorization(clients),
      listMcpConnections: new ListMcpConnections(connections),
      revokeMcpConnection: new RevokeMcpConnection(connections),
    }),
  });
  return { appRouter, codes };
}

const request = { clientId: 'c1', redirectUri: REDIRECT_URI, responseType: 'code', codeChallenge: 'c'.repeat(43), codeChallengeMethod: 'S256', scope: 'read write', state: 's1' };

describe('mcp.reviewAuthorization', () => {
  it('shows who asks and for what, to a signed-in user', async () => {
    const { appRouter } = await setup();
    expect(await callProcedure(appRouter, 'mcp.reviewAuthorization', request)).toMatchObject({
      status: 200,
      data: { clientName: 'Claude', redirectUri: REDIRECT_URI, scopes: ['read', 'write'] },
    });
    expect((await callProcedure(appRouter, 'mcp.reviewAuthorization', request, { context: {} })).status).toBe(401);
  });

  it('answers the code of a request it cannot show', async () => {
    const { appRouter } = await setup();
    expect(await callProcedure(appRouter, 'mcp.reviewAuthorization', { ...request, clientId: 'nobody' })).toMatchObject({ status: 404, appError: { code: 'OAUTH_CLIENT_NOT_FOUND' } });
    expect(await callProcedure(appRouter, 'mcp.reviewAuthorization', { ...request, redirectUri: 'https://evil.example/cb' })).toMatchObject({
      status: 400,
      appError: { code: 'OAUTH_REDIRECT_URI_NOT_REGISTERED' },
    });
  });
});

describe('mcp.approveAuthorization and mcp.denyAuthorization', () => {
  it('sends the code back to the client for the scopes the user kept', async () => {
    const { appRouter, codes } = await setup();
    const approved = await callProcedure(appRouter, 'mcp.approveAuthorization', { request, grantedScopes: ['read'] }, { mutation: true });
    expect(approved.data).toEqual({ redirectTo: `${REDIRECT_URI}?code=the-code&state=s1` });
    expect(codes.saved.get('hash(the-code)')?.snapshot()).toMatchObject({ userId: ADA, scopes: ['read'] });
  });

  it('tells the client the user refused', async () => {
    const { appRouter } = await setup();
    const denied = await callProcedure(appRouter, 'mcp.denyAuthorization', request, { mutation: true });
    expect(denied.data).toEqual({ redirectTo: `${REDIRECT_URI}?error=access_denied&state=s1` });
  });
});

describe('mcp.connections and mcp.revokeConnection', () => {
  it('lists the connections of the user and revokes one', async () => {
    const { appRouter } = await setup();
    expect((await callProcedure(appRouter, 'mcp.connections', undefined)).data).toEqual([{ id: CONNECTION, clientName: 'Claude', scopes: ['read'], createdAt: NOW, lastUsedAt: null }]);
    expect((await callProcedure(appRouter, 'mcp.revokeConnection', { connectionId: CONNECTION }, { mutation: true })).status).toBe(200);
    expect(await callProcedure(appRouter, 'mcp.revokeConnection', { connectionId: CONNECTION }, { mutation: true })).toMatchObject({
      status: 404,
      appError: { code: 'MCP_CONNECTION_NOT_FOUND' },
    });
  });
});
