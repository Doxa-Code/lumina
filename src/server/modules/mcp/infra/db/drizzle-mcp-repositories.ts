import { desc, eq, and } from 'drizzle-orm';
import type { Database } from '../../../../kernel/infra/db/client.js';
import type { McpConnectionSummary } from '../../application/dto/mcp-dto.js';
import type { AuthorizationCodeRepository, McpConnectionRepository, OAuthClientRepository } from '../../application/usecases/mcp-ports.js';
import { AuthorizationCode } from '../../domain/authorization-code.js';
import { McpConnection } from '../../domain/mcp-connection.js';
import { MCP_SCOPES, type McpScope } from '../../domain/mcp-scopes.js';
import { CLIENT_AUTHENTICATIONS, type ClientAuthentication, OAuthClient } from '../../domain/oauth-client.js';
import { mcpConnections, oauthAuthorizationCodes, oauthClients } from './schema.js';

/** Client ids are UUIDs: anything else, sent by an unknown client, is not looked up (Postgres would refuse it). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Scopes as stored: anything unknown (a scope since removed) is dropped. */
const storedScopes = (scopes: unknown): McpScope[] => (Array.isArray(scopes) ? MCP_SCOPES.filter((scope) => scopes.includes(scope)) : []);
/** An unknown method is read as the strictest one: the client must authenticate with a secret it no longer can. */
const storedAuthentication = (value: string): ClientAuthentication =>
  (CLIENT_AUTHENTICATIONS as readonly string[]).includes(value) ? (value as ClientAuthentication) : 'client_secret_basic';

export class DrizzleOAuthClientRepository implements OAuthClientRepository {
  constructor(private readonly database: Database) {}

  async findById(id: string): Promise<OAuthClient | null> {
    if (!UUID.test(id)) return null;
    const [row] = await this.database.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1);
    return row ? OAuthClient.restore({ ...row, authentication: storedAuthentication(row.authentication) }) : null;
  }

  async save(client: OAuthClient): Promise<void> {
    await this.database.insert(oauthClients).values(client.snapshot());
  }
}

export class DrizzleAuthorizationCodeRepository implements AuthorizationCodeRepository {
  constructor(private readonly database: Database) {}

  async save(code: AuthorizationCode): Promise<void> {
    await this.database.insert(oauthAuthorizationCodes).values(code.snapshot());
  }

  async take(codeHash: string): Promise<AuthorizationCode | null> {
    const [row] = await this.database.delete(oauthAuthorizationCodes).where(eq(oauthAuthorizationCodes.codeHash, codeHash)).returning();
    return row ? AuthorizationCode.restore({ ...row, scopes: storedScopes(row.scopes) }) : null;
  }
}

export class DrizzleMcpConnectionRepository implements McpConnectionRepository {
  constructor(private readonly database: Database) {}

  private async findWhere(condition: ReturnType<typeof eq>): Promise<McpConnection | null> {
    const [row] = await this.database.select().from(mcpConnections).where(condition).limit(1);
    return row ? McpConnection.restore({ ...row, scopes: storedScopes(row.scopes) }) : null;
  }

  findByAccessTokenHash(accessTokenHash: string): Promise<McpConnection | null> {
    return this.findWhere(eq(mcpConnections.accessTokenHash, accessTokenHash));
  }

  findByRefreshTokenHash(refreshTokenHash: string): Promise<McpConnection | null> {
    return this.findWhere(eq(mcpConnections.refreshTokenHash, refreshTokenHash));
  }

  async save(connection: McpConnection): Promise<void> {
    const { id, clientId, userId, createdAt, ...changes } = connection.snapshot();
    await this.database
      .insert(mcpConnections)
      .values({ id, clientId, userId, createdAt, ...changes })
      .onConflictDoUpdate({ target: mcpConnections.id, set: changes });
  }

  async listByUser(userId: string): Promise<McpConnectionSummary[]> {
    const rows = await this.database
      .select({
        id: mcpConnections.id,
        clientName: oauthClients.name,
        scopes: mcpConnections.scopes,
        createdAt: mcpConnections.createdAt,
        lastUsedAt: mcpConnections.lastUsedAt,
      })
      .from(mcpConnections)
      .innerJoin(oauthClients, eq(oauthClients.id, mcpConnections.clientId))
      .where(eq(mcpConnections.userId, userId))
      .orderBy(desc(mcpConnections.createdAt));
    return rows.map((row) => ({ ...row, scopes: storedScopes(row.scopes) }));
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const deleted = await this.database
      .delete(mcpConnections)
      .where(and(eq(mcpConnections.userId, userId), eq(mcpConnections.id, id)))
      .returning({ id: mcpConnections.id });
    return deleted.length > 0;
  }
}
