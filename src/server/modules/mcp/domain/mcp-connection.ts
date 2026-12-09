import { type Either, left, right } from '../../../../shared/either.js';
import { McpScopes, type McpScope } from './mcp-scopes.js';
import { InvalidAccessTokenError, InvalidGrantError } from './oauth-errors.js';

export const ACCESS_TOKEN_LIFETIME_MS = 60 * 60_000;
export const REFRESH_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60_000;
/** How stale the last-used time may get before a request writes it again. */
const LAST_USED_PRECISION_MS = 60_000;

/** The hashes of a pair of tokens: the tokens themselves are credentials and are never kept. */
export interface McpTokenHashes {
  accessTokenHash: string;
  refreshTokenHash: string;
}

export interface McpConnectionSnapshot extends McpTokenHashes {
  id: string;
  clientId: string;
  userId: string;
  scopes: McpScope[];
  accessTokenExpiresAt: Date;
  refreshTokenExpiresAt: Date;
  createdAt: Date;
  lastUsedAt: Date | null;
}

/**
 * The access a user gave a client over MCP: it acts as that user, within its scopes, until the user revokes it or
 * the client stops refreshing it. The access token is short-lived; each refresh replaces both tokens.
 */
export class McpConnection {
  private constructor(private props: McpConnectionSnapshot) {}

  static open(input: { id: string; clientId: string; userId: string; scopes: McpScopes; tokens: McpTokenHashes; now: Date }): McpConnection {
    const { id, clientId, userId, scopes, tokens, now } = input;
    return new McpConnection({ id, clientId, userId, scopes: scopes.list, ...McpConnection.expirations(now), ...tokens, createdAt: now, lastUsedAt: null });
  }

  static restore(snapshot: McpConnectionSnapshot): McpConnection {
    return new McpConnection({ ...snapshot, scopes: [...snapshot.scopes] });
  }

  private static expirations(now: Date) {
    return {
      accessTokenExpiresAt: new Date(now.getTime() + ACCESS_TOKEN_LIFETIME_MS),
      refreshTokenExpiresAt: new Date(now.getTime() + REFRESH_TOKEN_LIFETIME_MS),
    };
  }

  get id(): string {
    return this.props.id;
  }

  get userId(): string {
    return this.props.userId;
  }

  get scopes(): McpScopes {
    return McpScopes.of(this.props.scopes);
  }

  /** Whether its access token still lets a request in. */
  authenticate(now: Date): Either<InvalidAccessTokenError, McpConnection> {
    return now.getTime() < this.props.accessTokenExpiresAt.getTime() ? right(this) : left(new InvalidAccessTokenError());
  }

  /** Replaces both tokens, if the refresh token was sent by the connection's client before it expired. */
  refresh(clientId: string, tokens: McpTokenHashes, now: Date): Either<InvalidGrantError, McpConnection> {
    if (clientId !== this.props.clientId || now.getTime() >= this.props.refreshTokenExpiresAt.getTime()) return left(new InvalidGrantError());
    this.props = { ...this.props, ...tokens, ...McpConnection.expirations(now) };
    return right(this);
  }

  /** Records a use; answers whether it changed enough to be saved. */
  markUsed(now: Date): boolean {
    const { lastUsedAt } = this.props;
    if (lastUsedAt && now.getTime() - lastUsedAt.getTime() < LAST_USED_PRECISION_MS) return false;
    this.props = { ...this.props, lastUsedAt: now };
    return true;
  }

  snapshot(): McpConnectionSnapshot {
    return { ...this.props, scopes: [...this.props.scopes] };
  }
}
