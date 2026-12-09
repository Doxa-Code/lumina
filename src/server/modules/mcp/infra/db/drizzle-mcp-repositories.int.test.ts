import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthorizationCode } from '../../domain/authorization-code.js';
import { McpConnection } from '../../domain/mcp-connection.js';
import { McpScopes } from '../../domain/mcp-scopes.js';
import { OAuthClient } from '../../domain/oauth-client.js';
import { DrizzleAuthorizationCodeRepository, DrizzleMcpConnectionRepository, DrizzleOAuthClientRepository } from './drizzle-mcp-repositories.js';

/** Its own schema, copied from `public` without the foreign keys, so it never writes there nor races other test files. */
const TEST_SCHEMA = 'tracklime_test_mcp';
const CLIENT = '6f1d2c3b-0000-4000-8000-0000000000c1';
const ADA = '6f1d2c3b-0000-4000-8000-0000000000a1';
const GRACE = '6f1d2c3b-0000-4000-8000-0000000000a2';
const CONNECTION = '6f1d2c3b-0000-4000-8000-0000000000b1';
const AT = new Date('2026-12-09T12:00:00Z');

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['oauth_clients', 'oauth_authorization_codes', 'mcp_connections']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.oauth_clients, ${TEST_SCHEMA}.oauth_authorization_codes, ${TEST_SCHEMA}.mcp_connections`);
});

async function saveClaude() {
  const registered = OAuthClient.register(CLIENT, { name: 'Claude', redirectUris: ['https://claude.ai/cb'], authentication: 'client_secret_post' }, 'secret-hash', AT);
  const client = registered.ok ? registered.value : expect.fail('invalid client');
  await new DrizzleOAuthClientRepository(drizzle(sql)).save(client);
  return client;
}

const connection = (id: string, userId: string, tokenSuffix: string) =>
  McpConnection.open({
    id,
    clientId: CLIENT,
    userId,
    scopes: McpScopes.of(['read', 'write']),
    tokens: { accessTokenHash: `a-${tokenSuffix}`, refreshTokenHash: `r-${tokenSuffix}` },
    now: AT,
  });

describe('DrizzleOAuthClientRepository', () => {
  it('saves a client and finds it as it was registered', async () => {
    const client = await saveClaude();
    expect((await new DrizzleOAuthClientRepository(drizzle(sql)).findById(CLIENT))?.snapshot()).toEqual(client.snapshot());
    expect(await new DrizzleOAuthClientRepository(drizzle(sql)).findById(ADA)).toBeNull();
    expect(await new DrizzleOAuthClientRepository(drizzle(sql)).findById('not-a-uuid')).toBeNull();
  });
});

describe('DrizzleAuthorizationCodeRepository', () => {
  it('hands a code out only once', async () => {
    const codes = new DrizzleAuthorizationCodeRepository(drizzle(sql));
    const code = AuthorizationCode.issue({ codeHash: 'h1', clientId: CLIENT, userId: ADA, redirectUri: 'https://claude.ai/cb', codeChallenge: 'c', scopes: McpScopes.of(['read']), now: AT });
    await codes.save(code);

    expect((await codes.take('h1'))?.snapshot()).toEqual(code.snapshot());
    expect(await codes.take('h1')).toBeNull();
  });
});

describe('DrizzleMcpConnectionRepository', () => {
  it('finds a connection by either token, follows a refresh, lists the user connections and deletes one', async () => {
    await saveClaude();
    const connections = new DrizzleMcpConnectionRepository(drizzle(sql));
    const adas = connection(CONNECTION, ADA, '1');
    await connections.save(adas);
    await connections.save(connection('6f1d2c3b-0000-4000-8000-0000000000b2', GRACE, '2'));

    expect((await connections.findByAccessTokenHash('a-1'))?.snapshot()).toEqual(adas.snapshot());
    adas.refresh(CLIENT, { accessTokenHash: 'a-3', refreshTokenHash: 'r-3' }, AT);
    await connections.save(adas);
    expect(await connections.findByRefreshTokenHash('r-1')).toBeNull();
    expect((await connections.findByRefreshTokenHash('r-3'))?.id).toBe(CONNECTION);

    expect(await connections.listByUser(ADA)).toEqual([{ id: CONNECTION, clientName: 'Claude', scopes: ['read', 'write'], createdAt: AT, lastUsedAt: null }]);
    expect(await connections.delete(GRACE, CONNECTION)).toBe(false);
    expect(await connections.delete(ADA, CONNECTION)).toBe(true);
    expect(await connections.listByUser(ADA)).toEqual([]);
  });
});
