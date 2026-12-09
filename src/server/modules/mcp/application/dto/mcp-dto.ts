import type { McpScope } from '../../domain/mcp-scopes.js';
import type { ClientAuthentication } from '../../domain/oauth-client.js';

export interface RegisterOAuthClientInput {
  name: string | null;
  redirectUris: string[];
  /** Defaults to `none`: a public client, as MCP clients usually are. */
  authentication: string | null;
}

export interface RegisteredOAuthClient {
  clientId: string;
  /** Only for a confidential client, and only now: Tracklime keeps just its hash. */
  clientSecret: string | null;
  name: string;
  redirectUris: string[];
  authentication: ClientAuthentication;
  createdAt: Date;
}

/** The query of `/oauth/authorize`, as the consent screen sends it back. */
export interface AuthorizationRequest {
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string | null;
  state: string | null;
}

/** What the consent screen shows the user. */
export interface AuthorizationReview {
  clientName: string;
  redirectUri: string;
  scopes: McpScope[];
}

/** Where to send the browser after the user answered: back to the client, with the code or the refusal. */
export interface AuthorizationAnswer {
  redirectTo: string;
}

export interface CodeExchangeInput {
  clientId: string;
  clientSecret: string | null;
  code: string;
  codeVerifier: string;
  redirectUri: string;
}

export interface TokenRefreshInput {
  clientId: string;
  clientSecret: string | null;
  refreshToken: string;
}

/** The token response of RFC 6749, in the words of the domain; the HTTP edge names the fields. */
export interface McpTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  scope: string;
}

/** Who an MCP request acts as, and what it may do. */
export interface McpPrincipal {
  userId: string;
  connectionId: string;
  scopes: McpScope[];
}

export interface McpConnectionSummary {
  id: string;
  clientName: string;
  scopes: McpScope[];
  createdAt: Date;
  lastUsedAt: Date | null;
}
