import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import type { IdGenerator } from '../../../../kernel/application/usecases/id-generator.js';
import { ACCESS_TOKEN_LIFETIME_MS, McpConnection, type McpTokenHashes } from '../../domain/mcp-connection.js';
import type { OAuthClient } from '../../domain/oauth-client.js';
import { ClientAuthenticationError, InvalidGrantError } from '../../domain/oauth-errors.js';
import type { CodeExchangeInput, McpTokens, TokenRefreshInput } from '../dto/mcp-dto.js';
import type { AuthorizationCodeRepository, McpConnectionRepository, OAuthClientRepository, TokenSecrets } from './mcp-ports.js';

async function authenticatedClient(
  clients: OAuthClientRepository,
  secrets: TokenSecrets,
  clientId: string,
  clientSecret: string | null,
): Promise<Either<ClientAuthenticationError, OAuthClient>> {
  const client = await clients.findById(clientId);
  const authenticated = client?.authenticates(clientSecret === null ? null : secrets.hash(clientSecret));
  return client && authenticated ? right(client) : left(new ClientAuthenticationError());
}

/** A new pair of tokens: what the client receives, and the hashes the connection keeps. */
function newTokens(secrets: TokenSecrets): { accessToken: string; refreshToken: string; hashes: McpTokenHashes } {
  const accessToken = secrets.generate();
  const refreshToken = secrets.generate();
  return { accessToken, refreshToken, hashes: { accessTokenHash: secrets.hash(accessToken), refreshTokenHash: secrets.hash(refreshToken) } };
}

const tokenResponse = (tokens: { accessToken: string; refreshToken: string }, connection: McpConnection): McpTokens => ({
  accessToken: tokens.accessToken,
  refreshToken: tokens.refreshToken,
  expiresInSeconds: ACCESS_TOKEN_LIFETIME_MS / 1000,
  scope: connection.scopes.toString(),
});

/** The authorization_code grant: the client trades the code for the tokens of a new connection. */
export class ExchangeAuthorizationCode {
  constructor(
    private readonly clients: OAuthClientRepository,
    private readonly codes: AuthorizationCodeRepository,
    private readonly connections: McpConnectionRepository,
    private readonly secrets: TokenSecrets,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: CodeExchangeInput): Promise<Either<ClientAuthenticationError | InvalidGrantError, McpTokens>> {
    const client = await authenticatedClient(this.clients, this.secrets, input.clientId, input.clientSecret);
    if (isLeft(client)) return client;
    const code = await this.codes.take(this.secrets.hash(input.code));
    if (!code) return left(new InvalidGrantError());
    const now = this.clock.now();
    const redeemed = code.redeem({ clientId: client.value.id, redirectUri: input.redirectUri, verifierChallenge: this.secrets.pkceChallenge(input.codeVerifier), now });
    if (isLeft(redeemed)) return redeemed;
    const tokens = newTokens(this.secrets);
    const connection = McpConnection.open({ id: this.ids.next(), clientId: client.value.id, ...redeemed.value, tokens: tokens.hashes, now });
    await this.connections.save(connection);
    return right(tokenResponse(tokens, connection));
  }
}

/** The refresh_token grant: both tokens of the connection are replaced, so a refresh token works once. */
export class RefreshMcpTokens {
  constructor(
    private readonly clients: OAuthClientRepository,
    private readonly connections: McpConnectionRepository,
    private readonly secrets: TokenSecrets,
    private readonly clock: Clock,
  ) {}

  async execute(input: TokenRefreshInput): Promise<Either<ClientAuthenticationError | InvalidGrantError, McpTokens>> {
    const client = await authenticatedClient(this.clients, this.secrets, input.clientId, input.clientSecret);
    if (isLeft(client)) return client;
    const connection = await this.connections.findByRefreshTokenHash(this.secrets.hash(input.refreshToken));
    if (!connection) return left(new InvalidGrantError());
    const tokens = newTokens(this.secrets);
    const refreshed = connection.refresh(client.value.id, tokens.hashes, this.clock.now());
    if (isLeft(refreshed)) return refreshed;
    await this.connections.save(refreshed.value);
    return right(tokenResponse(tokens, refreshed.value));
  }
}
