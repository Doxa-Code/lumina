import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthorizationCode } from '../../domain/authorization-code.js';
import type { McpConnection } from '../../domain/mcp-connection.js';
import type { OAuthClient } from '../../domain/oauth-client.js';
import type { AuthorizationRequest, McpConnectionSummary } from '../dto/mcp-dto.js';
import { AuthenticateMcpRequest } from './authenticate-mcp-request.js';
import { ApproveAuthorization, DenyAuthorization, ReviewAuthorizationRequest } from './authorize-mcp-client.js';
import { ExchangeAuthorizationCode, RefreshMcpTokens } from './issue-mcp-tokens.js';
import { ListMcpConnections, RevokeMcpConnection } from './manage-mcp-connections.js';
import type { AuthorizationCodeRepository, McpConnectionRepository, OAuthClientRepository, TokenSecrets } from './mcp-ports.js';
import { RegisterOAuthClient } from './register-oauth-client.js';

const START = new Date('2026-12-09T12:00:00Z');
const HOUR = 60 * 60_000;
const REDIRECT_URI = 'https://claude.ai/api/mcp/auth_callback';

class MemoryClients implements OAuthClientRepository {
  readonly saved = new Map<string, OAuthClient>();
  async findById(id: string) {
    return this.saved.get(id) ?? null;
  }
  async save(client: OAuthClient) {
    this.saved.set(client.id, client);
  }
}

class MemoryCodes implements AuthorizationCodeRepository {
  readonly saved = new Map<string, AuthorizationCode>();
  async save(code: AuthorizationCode) {
    this.saved.set(code.snapshot().codeHash, code);
  }
  async take(codeHash: string) {
    const code = this.saved.get(codeHash) ?? null;
    this.saved.delete(codeHash);
    return code;
  }
}

class MemoryConnections implements McpConnectionRepository {
  readonly saved = new Map<string, McpConnection>();
  saves = 0;
  constructor(private readonly clients: MemoryClients) {}
  private find(matches: (connection: McpConnection) => boolean) {
    return [...this.saved.values()].find(matches) ?? null;
  }
  async findByAccessTokenHash(hash: string) {
    return this.find((connection) => connection.snapshot().accessTokenHash === hash);
  }
  async findByRefreshTokenHash(hash: string) {
    return this.find((connection) => connection.snapshot().refreshTokenHash === hash);
  }
  async save(connection: McpConnection) {
    this.saves++;
    this.saved.set(connection.id, connection);
  }
  async listByUser(userId: string): Promise<McpConnectionSummary[]> {
    return [...this.saved.values()]
      .map((connection) => connection.snapshot())
      .filter((connection) => connection.userId === userId)
      .map(({ id, clientId, scopes, createdAt, lastUsedAt }) => ({ id, clientName: this.clients.saved.get(clientId)?.name ?? '', scopes, createdAt, lastUsedAt }));
  }
  async delete(userId: string, id: string) {
    return this.saved.get(id)?.userId === userId && this.saved.delete(id);
  }
}

/** Secrets are numbered so a test can name them; a hash and a challenge show what they were made of. */
function fakeSecrets(): TokenSecrets {
  let next = 0;
  return { generate: () => `secret-${++next}`, hash: (secret) => `hash(${secret})`, pkceChallenge: (verifier) => `challenge(${verifier})` };
}

function setup() {
  let now = START;
  const clock = { now: () => now };
  let nextId = 0;
  const ids = { next: () => `id-${++nextId}` };
  const secrets = fakeSecrets();
  const clients = new MemoryClients();
  const codes = new MemoryCodes();
  const connections = new MemoryConnections(clients);
  return {
    clients,
    codes,
    connections,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
    register: new RegisterOAuthClient(clients, secrets, ids, clock),
    review: new ReviewAuthorizationRequest(clients),
    approve: new ApproveAuthorization(clients, codes, secrets, clock),
    deny: new DenyAuthorization(clients),
    exchange: new ExchangeAuthorizationCode(clients, codes, connections, secrets, ids, clock),
    refresh: new RefreshMcpTokens(clients, connections, secrets, clock),
    authenticate: new AuthenticateMcpRequest(connections, secrets, clock),
    list: new ListMcpConnections(connections),
    revoke: new RevokeMcpConnection(connections),
  };
}

type Setup = ReturnType<typeof setup>;
const valueOf = <T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T => (result.ok ? result.value : expect.fail(result.error.message));

const request = (clientId: string, overrides: Partial<AuthorizationRequest> = {}): AuthorizationRequest => ({
  clientId,
  redirectUri: REDIRECT_URI,
  responseType: 'code',
  codeChallenge: 'challenge(verifier-of-claude-0000000000000000000000000000000)',
  codeChallengeMethod: 'S256',
  scope: 'read write',
  state: 'xyz',
  ...overrides,
});
const VERIFIER = 'verifier-of-claude-0000000000000000000000000000000';

async function registerClaude(app: Setup, authentication: string | null = null) {
  return valueOf(await app.register.execute({ name: 'Claude', redirectUris: [REDIRECT_URI], authentication }));
}

/** Registers Claude, approves it as Ada and answers the code sent back to Claude. */
async function approvedCode(app: Setup, granted: Array<'read' | 'write'> = ['read', 'write']) {
  const client = await registerClaude(app);
  const answer = valueOf(await app.approve.execute({ userId: 'ada', request: request(client.clientId), grantedScopes: granted }));
  return { client, code: new URL(answer.redirectTo).searchParams.get('code')! };
}

describe('registering an OAuth client', () => {
  it('registers a public client by default, without a secret', async () => {
    const app = setup();
    const client = await registerClaude(app);
    expect(client).toMatchObject({ clientId: 'id-1', clientSecret: null, name: 'Claude', authentication: 'none' });
  });

  it('hands a confidential client its secret once and keeps only the hash', async () => {
    const app = setup();
    const client = await registerClaude(app, 'client_secret_post');
    expect(client.clientSecret).toBe('secret-1');
    expect(app.clients.saved.get(client.clientId)?.snapshot().secretHash).toBe('hash(secret-1)');
  });

  it('refuses invalid metadata', async () => {
    const registered = await setup().register.execute({ name: null, redirectUris: ['http://evil.example/cb'], authentication: null });
    expect(!registered.ok && registered.error.code).toBe('OAUTH_CLIENT_METADATA_INVALID');
  });
});

describe('reviewing an authorization request', () => {
  let app: Setup;
  let clientId: string;
  beforeEach(async () => {
    app = setup();
    clientId = (await registerClaude(app)).clientId;
  });

  it('shows the client name and the requested scopes', async () => {
    expect(valueOf(await app.review.execute(request(clientId, { scope: 'read' })))).toEqual({ clientName: 'Claude', redirectUri: REDIRECT_URI, scopes: ['read'] });
  });

  it('refuses an unknown client and a redirect URI the client did not register', async () => {
    const unknown = await app.review.execute(request('nobody'));
    expect(!unknown.ok && unknown.error.code).toBe('OAUTH_CLIENT_NOT_FOUND');
    const elsewhere = await app.review.execute(request(clientId, { redirectUri: 'https://evil.example/cb' }));
    expect(!elsewhere.ok && elsewhere.error.code).toBe('OAUTH_REDIRECT_URI_NOT_REGISTERED');
  });

  it('requires the code flow with a PKCE S256 challenge', async () => {
    for (const overrides of [{ responseType: 'token' }, { codeChallengeMethod: 'plain' }, { codeChallenge: '' }]) {
      const reviewed = await app.review.execute(request(clientId, overrides));
      expect(!reviewed.ok && reviewed.error.params).toEqual({ parameter: Object.keys(overrides)[0]! });
    }
  });
});

describe('answering an authorization request', () => {
  it('sends the code and the state back to the client, keeping only the hash of the code', async () => {
    const app = setup();
    const { code } = await approvedCode(app);
    expect(code).toBe('secret-1');
    expect(app.codes.saved.get('hash(secret-1)')?.snapshot()).toMatchObject({ userId: 'ada', scopes: ['read', 'write'], redirectUri: REDIRECT_URI });
  });

  it('keeps the query the redirect URI already has, and echoes the state', async () => {
    const app = setup();
    const client = valueOf(await app.register.execute({ name: null, redirectUris: ['http://localhost:6274/cb?x=1'], authentication: null }));
    const answer = valueOf(await app.approve.execute({ userId: 'ada', request: request(client.clientId, { redirectUri: 'http://localhost:6274/cb?x=1' }), grantedScopes: ['read'] }));
    expect(answer.redirectTo).toBe('http://localhost:6274/cb?x=1&code=secret-1&state=xyz');
  });

  it('tells the client the user denied it', async () => {
    const app = setup();
    const client = await registerClaude(app);
    const answer = valueOf(await app.deny.execute(request(client.clientId)));
    expect(answer.redirectTo).toBe(`${REDIRECT_URI}?error=access_denied&state=xyz`);
  });

  it('does not approve a request it would not show', async () => {
    const approved = await setup().approve.execute({ userId: 'ada', request: request('nobody'), grantedScopes: ['read'] });
    expect(!approved.ok && approved.error.code).toBe('OAUTH_CLIENT_NOT_FOUND');
  });
});

describe('exchanging the code for tokens', () => {
  it('opens a connection with the granted scopes and answers the tokens', async () => {
    const app = setup();
    const { client, code } = await approvedCode(app, ['read']);
    const tokens = valueOf(await app.exchange.execute({ clientId: client.clientId, clientSecret: null, code, codeVerifier: VERIFIER, redirectUri: REDIRECT_URI }));
    expect(tokens).toEqual({ accessToken: 'secret-2', refreshToken: 'secret-3', expiresInSeconds: 3600, scope: 'read' });
    expect([...app.connections.saved.values()][0]?.snapshot()).toMatchObject({ userId: 'ada', clientId: client.clientId, accessTokenHash: 'hash(secret-2)' });
  });

  it('uses a code only once', async () => {
    const app = setup();
    const { client, code } = await approvedCode(app);
    const exchange = () => app.exchange.execute({ clientId: client.clientId, clientSecret: null, code, codeVerifier: VERIFIER, redirectUri: REDIRECT_URI });
    expect((await exchange()).ok).toBe(true);
    const again = await exchange();
    expect(!again.ok && again.error.code).toBe('OAUTH_GRANT_INVALID');
  });

  it('refuses a wrong PKCE verifier', async () => {
    const app = setup();
    const { client, code } = await approvedCode(app);
    const exchanged = await app.exchange.execute({ clientId: client.clientId, clientSecret: null, code, codeVerifier: 'another-verifier', redirectUri: REDIRECT_URI });
    expect(!exchanged.ok && exchanged.error.code).toBe('OAUTH_GRANT_INVALID');
  });

  it('refuses a confidential client without its secret, and an unknown client', async () => {
    const app = setup();
    const client = await registerClaude(app, 'client_secret_basic');
    const unauthenticated = await app.exchange.execute({ clientId: client.clientId, clientSecret: 'wrong', code: 'x', codeVerifier: VERIFIER, redirectUri: REDIRECT_URI });
    expect(!unauthenticated.ok && unauthenticated.error.code).toBe('OAUTH_CLIENT_AUTHENTICATION_FAILED');
    const unknown = await app.exchange.execute({ clientId: 'nobody', clientSecret: null, code: 'x', codeVerifier: VERIFIER, redirectUri: REDIRECT_URI });
    expect(!unknown.ok && unknown.error.code).toBe('OAUTH_CLIENT_AUTHENTICATION_FAILED');
  });
});

describe('using and refreshing a connection', () => {
  async function connected() {
    const app = setup();
    const { client, code } = await approvedCode(app);
    const tokens = valueOf(await app.exchange.execute({ clientId: client.clientId, clientSecret: null, code, codeVerifier: VERIFIER, redirectUri: REDIRECT_URI }));
    return { app, client, tokens };
  }

  it('lets a request in as the user who connected, with the scopes granted', async () => {
    const { app, tokens } = await connected();
    expect(valueOf(await app.authenticate.execute(tokens.accessToken))).toEqual({ userId: 'ada', connectionId: 'id-2', scopes: ['read', 'write'] });
  });

  it('refuses an unknown or expired access token', async () => {
    const { app, tokens } = await connected();
    const unknown = await app.authenticate.execute('nope');
    expect(!unknown.ok && unknown.error.code).toBe('OAUTH_ACCESS_TOKEN_INVALID');
    app.advance(HOUR);
    const expired = await app.authenticate.execute(tokens.accessToken);
    expect(!expired.ok && expired.error.code).toBe('OAUTH_ACCESS_TOKEN_INVALID');
  });

  it('replaces both tokens on refresh: the old ones stop working', async () => {
    const { app, client, tokens } = await connected();
    app.advance(2 * HOUR);
    const renewed = valueOf(await app.refresh.execute({ clientId: client.clientId, clientSecret: null, refreshToken: tokens.refreshToken }));
    expect((await app.authenticate.execute(renewed.accessToken)).ok).toBe(true);
    expect((await app.authenticate.execute(tokens.accessToken)).ok).toBe(false);
    const reused = await app.refresh.execute({ clientId: client.clientId, clientSecret: null, refreshToken: tokens.refreshToken });
    expect(!reused.ok && reused.error.code).toBe('OAUTH_GRANT_INVALID');
  });

  it('notes the last use without writing on every request', async () => {
    const { app, tokens } = await connected();
    const savesBefore = app.connections.saves;
    await app.authenticate.execute(tokens.accessToken);
    await app.authenticate.execute(tokens.accessToken);
    expect(app.connections.saves - savesBefore).toBe(1);
  });

  it('lists the user connections and revokes one, which stops its token at once', async () => {
    const { app, tokens } = await connected();
    expect(await app.list.execute({ userId: 'ada' })).toEqual([{ id: 'id-2', clientName: 'Claude', scopes: ['read', 'write'], createdAt: START, lastUsedAt: null }]);
    const othersRevoke = await app.revoke.execute({ userId: 'grace', connectionId: 'id-2' });
    expect(!othersRevoke.ok && othersRevoke.error.code).toBe('MCP_CONNECTION_NOT_FOUND');
    expect((await app.revoke.execute({ userId: 'ada', connectionId: 'id-2' })).ok).toBe(true);
    expect((await app.authenticate.execute(tokens.accessToken)).ok).toBe(false);
  });
});
