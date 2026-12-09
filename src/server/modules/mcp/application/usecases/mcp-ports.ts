import type { AuthorizationCode } from '../../domain/authorization-code.js';
import type { McpConnection } from '../../domain/mcp-connection.js';
import type { OAuthClient } from '../../domain/oauth-client.js';
import type { McpConnectionSummary } from '../dto/mcp-dto.js';

export interface OAuthClientRepository {
  findById(id: string): Promise<OAuthClient | null>;
  save(client: OAuthClient): Promise<void>;
}

export interface AuthorizationCodeRepository {
  save(code: AuthorizationCode): Promise<void>;
  /** Removes the code and answers it, so two exchanges of the same code can never both succeed. */
  take(codeHash: string): Promise<AuthorizationCode | null>;
}

export interface McpConnectionRepository {
  findByAccessTokenHash(accessTokenHash: string): Promise<McpConnection | null>;
  findByRefreshTokenHash(refreshTokenHash: string): Promise<McpConnection | null>;
  save(connection: McpConnection): Promise<void>;
  /** The user's connections with the name of each client, the newest first. */
  listByUser(userId: string): Promise<McpConnectionSummary[]>;
  delete(userId: string, id: string): Promise<boolean>;
}

/** Makes the secrets the OAuth flow hands out (client secrets, codes, tokens) and the hashes kept in their place. */
export interface TokenSecrets {
  generate(): string;
  hash(secret: string): string;
  /** The PKCE S256 challenge of a verifier: base64url(SHA-256(verifier)). */
  pkceChallenge(verifier: string): string;
}
