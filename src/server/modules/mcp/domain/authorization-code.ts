import { type Either, left, right } from '../../../../shared/either.js';
import { McpScopes, type McpScope } from './mcp-scopes.js';
import { InvalidGrantError } from './oauth-errors.js';

/** How long the client has to exchange the code for tokens after the user approved. */
export const AUTHORIZATION_CODE_LIFETIME_MS = 10 * 60_000;

export interface AuthorizationCodeSnapshot {
  /** Only the hash is kept: the code itself is a credential. */
  codeHash: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  /** The PKCE S256 challenge the client sent with the authorization request. */
  codeChallenge: string;
  scopes: McpScope[];
  expiresAt: Date;
}

export interface CodeRedemption {
  clientId: string;
  redirectUri: string;
  /** The S256 challenge of the verifier the client sent to the token endpoint. */
  verifierChallenge: string;
  now: Date;
}

/** The single-use proof that a user approved a client, which the client exchanges for its tokens. */
export class AuthorizationCode {
  private constructor(private readonly props: AuthorizationCodeSnapshot) {}

  static issue(input: Omit<AuthorizationCodeSnapshot, 'expiresAt' | 'scopes'> & { scopes: McpScopes; now: Date }): AuthorizationCode {
    const { now, scopes, ...rest } = input;
    return new AuthorizationCode({ ...rest, scopes: scopes.list, expiresAt: new Date(now.getTime() + AUTHORIZATION_CODE_LIFETIME_MS) });
  }

  static restore(snapshot: AuthorizationCodeSnapshot): AuthorizationCode {
    return new AuthorizationCode({ ...snapshot, scopes: [...snapshot.scopes] });
  }

  /** Who approved and what they granted, if the code is redeemed as it was issued: same client, same redirect URI, the right verifier, in time. */
  redeem(redemption: CodeRedemption): Either<InvalidGrantError, { userId: string; scopes: McpScopes }> {
    const { clientId, redirectUri, codeChallenge, expiresAt } = this.props;
    const valid =
      redemption.clientId === clientId &&
      redemption.redirectUri === redirectUri &&
      redemption.verifierChallenge === codeChallenge &&
      redemption.now.getTime() < expiresAt.getTime();
    return valid ? right({ userId: this.props.userId, scopes: McpScopes.of(this.props.scopes) }) : left(new InvalidGrantError());
  }

  snapshot(): AuthorizationCodeSnapshot {
    return { ...this.props, scopes: [...this.props.scopes] };
  }
}
