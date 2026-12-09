import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { InvalidAccessTokenError } from '../../domain/oauth-errors.js';
import type { McpPrincipal } from '../dto/mcp-dto.js';
import type { McpConnectionRepository, TokenSecrets } from './mcp-ports.js';

/** Who a request to the MCP server acts as: the user of the connection its bearer token belongs to. */
export class AuthenticateMcpRequest {
  constructor(
    private readonly connections: McpConnectionRepository,
    private readonly secrets: TokenSecrets,
    private readonly clock: Clock,
  ) {}

  async execute(accessToken: string): Promise<Either<InvalidAccessTokenError, McpPrincipal>> {
    const connection = await this.connections.findByAccessTokenHash(this.secrets.hash(accessToken));
    if (!connection) return left(new InvalidAccessTokenError());
    const now = this.clock.now();
    const authenticated = connection.authenticate(now);
    if (isLeft(authenticated)) return authenticated;
    if (connection.markUsed(now)) await this.connections.save(connection);
    return right({ userId: connection.userId, connectionId: connection.id, scopes: connection.scopes.list });
  }
}
