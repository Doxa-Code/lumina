import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import express from 'express';
import { z } from 'zod';
import { afterEach, describe, expect, it } from 'vitest';
import type { Context } from '../../../../../kernel/infra/drivers/trpc/context.js';
import { projectProcedure, protectedProcedure, router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { AuthenticateMcpRequest } from '../../../application/usecases/authenticate-mcp-request.js';
import type { TokenSecrets } from '../../../application/usecases/mcp-ports.js';
import { McpConnection } from '../../../domain/mcp-connection.js';
import { McpScopes } from '../../../domain/mcp-scopes.js';
import { InMemoryMcpConnectionRepository, InMemoryOAuthClientRepository } from '../../db/in-memory-mcp-repositories.js';
import { PlatformOperations } from '../mcp/platform-operations.js';
import { createMcpHttpRouter } from './mcp-http-router.js';

const APP_URL = 'https://tracklime.test';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-09T12:00:00Z');
const servers: Array<{ close: () => void }> = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

const appRouter = router({
  auth: router({ me: protectedProcedure.query(({ ctx }) => ({ id: ctx.user.id })) }),
  runbooks: router({
    save: projectProcedure.input(z.object({ title: z.string() })).mutation(({ ctx, input }) => ({ projectId: ctx.project.id, title: input.title })),
  }),
});

async function setup() {
  const secrets: TokenSecrets = { generate: () => 'unused', hash: (secret) => `hash(${secret})`, pkceChallenge: (verifier) => verifier };
  const connections = new InMemoryMcpConnectionRepository(new InMemoryOAuthClientRepository());
  for (const [token, scopes] of [['full-token', ['read', 'write']], ['read-token', ['read']]] as const) {
    await connections.save(
      McpConnection.open({ id: token, clientId: 'c1', userId: 'ada', scopes: McpScopes.of(scopes), tokens: { accessTokenHash: `hash(${token})`, refreshTokenHash: `refresh-${token}` }, now: NOW }),
    );
  }
  const operations = new PlatformOperations(appRouter, { 'auth.me': 'The signed-in user.' }, async ({ req, res, userId, projectId }) => {
    const context: Context = { req, res, user: { id: userId, toJSON: () => ({}) } };
    if (projectId === PROJECT) context.project = { id: PROJECT, organizationId: 'o1', name: 'Shop', slug: 'shop', environment: 'production' };
    return context;
  });
  const app = express();
  app.use(express.json());
  app.use(createMcpHttpRouter({ appUrl: APP_URL, authenticateMcpRequest: new AuthenticateMcpRequest(connections, secrets, { now: () => NOW }), operations }));
  const server = app.listen(0);
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as { port: number }).port}/mcp`;
}

async function connect(url: string, token: string) {
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  return client;
}

describe('the MCP endpoint', () => {
  it('asks for a token, pointing the client at the OAuth metadata', async () => {
    const url = await setup();
    const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe(`Bearer resource_metadata="${APP_URL}/.well-known/oauth-protected-resource/mcp"`);

    const invalid = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer nope' }, body: '{}' });
    expect(invalid.status).toBe(401);
    expect(invalid.headers.get('www-authenticate')).toContain('error="invalid_token"');
  });

  it('lists the tools and runs them as the user of the connection', async () => {
    const client = await connect(await setup(), 'full-token');
    expect(client.getServerVersion()?.name).toBe('tracklime');
    expect(client.getInstructions()).toContain('projectId');
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(['auth_me', 'runbooks_save']);

    const me = await client.callTool({ name: 'auth_me', arguments: {} });
    expect(me.content).toEqual([{ type: 'text', text: '{"id":"ada"}' }]);
    const saved = await client.callTool({ name: 'runbooks_save', arguments: { projectId: PROJECT, title: 'Payments' } });
    expect(saved.content).toEqual([{ type: 'text', text: `{"projectId":"${PROJECT}","title":"Payments"}` }]);
    await client.close();
  });

  it('gives a read-only connection only the queries', async () => {
    const client = await connect(await setup(), 'read-token');
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(['auth_me']);
    const refused = await client.callTool({ name: 'runbooks_save', arguments: { projectId: PROJECT, title: 'x' } });
    expect(refused.isError).toBe(true);
    await client.close();
  });

  it('answers 405 to GET and DELETE: the server keeps no session to stream or end', async () => {
    const url = await setup();
    for (const method of ['GET', 'DELETE']) {
      const response = await fetch(url, { method, headers: { authorization: 'Bearer full-token' } });
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
    }
  });
});
