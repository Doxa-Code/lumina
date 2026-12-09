import type { McpConnectionSummary } from '../../application/dto/mcp-dto.js';
import type { AuthorizationCodeRepository, McpConnectionRepository, OAuthClientRepository } from '../../application/usecases/mcp-ports.js';
import type { AuthorizationCode } from '../../domain/authorization-code.js';
import type { McpConnection } from '../../domain/mcp-connection.js';
import type { OAuthClient } from '../../domain/oauth-client.js';

/** In-memory stand-ins of the MCP repositories, for the tests of the use cases and of the edges. */
export class InMemoryOAuthClientRepository implements OAuthClientRepository {
  readonly saved = new Map<string, OAuthClient>();

  async findById(id: string): Promise<OAuthClient | null> {
    return this.saved.get(id) ?? null;
  }

  async save(client: OAuthClient): Promise<void> {
    this.saved.set(client.id, client);
  }
}

export class InMemoryAuthorizationCodeRepository implements AuthorizationCodeRepository {
  readonly saved = new Map<string, AuthorizationCode>();

  async save(code: AuthorizationCode): Promise<void> {
    this.saved.set(code.snapshot().codeHash, code);
  }

  async take(codeHash: string): Promise<AuthorizationCode | null> {
    const code = this.saved.get(codeHash) ?? null;
    this.saved.delete(codeHash);
    return code;
  }
}

export class InMemoryMcpConnectionRepository implements McpConnectionRepository {
  readonly saved = new Map<string, McpConnection>();
  saves = 0;

  constructor(private readonly clients: InMemoryOAuthClientRepository) {}

  private find(matches: (connection: McpConnection) => boolean): McpConnection | null {
    return [...this.saved.values()].find(matches) ?? null;
  }

  async findByAccessTokenHash(accessTokenHash: string): Promise<McpConnection | null> {
    return this.find((connection) => connection.snapshot().accessTokenHash === accessTokenHash);
  }

  async findByRefreshTokenHash(refreshTokenHash: string): Promise<McpConnection | null> {
    return this.find((connection) => connection.snapshot().refreshTokenHash === refreshTokenHash);
  }

  async save(connection: McpConnection): Promise<void> {
    this.saves++;
    this.saved.set(connection.id, connection);
  }

  async listByUser(userId: string): Promise<McpConnectionSummary[]> {
    return [...this.saved.values()]
      .map((connection) => connection.snapshot())
      .filter((connection) => connection.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(({ id, clientId, scopes, createdAt, lastUsedAt }) => ({ id, clientName: this.clients.saved.get(clientId)?.name ?? '', scopes, createdAt, lastUsedAt }));
  }

  async delete(userId: string, id: string): Promise<boolean> {
    return this.saved.get(id)?.userId === userId && this.saved.delete(id);
  }
}
