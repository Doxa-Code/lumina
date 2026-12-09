import { UnauthenticatedError, ValidationError } from '../../../../shared/app-error.js';

/**
 * The grant sent to the token endpoint cannot be used: unknown, expired, already used, issued to another client or
 * redirect URI, or the PKCE verifier does not match. One error for all, so a caller learns nothing about which.
 */
export class InvalidGrantError extends ValidationError<'OAUTH_GRANT_INVALID'> {
  constructor() {
    super('OAUTH_GRANT_INVALID', 'The authorization code or refresh token is invalid, expired or was issued to another client.');
  }
}

/** The client is unknown, or its secret does not match. */
export class ClientAuthenticationError extends UnauthenticatedError<'OAUTH_CLIENT_AUTHENTICATION_FAILED'> {
  constructor() {
    super('OAUTH_CLIENT_AUTHENTICATION_FAILED', 'The client could not be authenticated.');
  }
}

/** The bearer token of an MCP request is unknown, expired or revoked. */
export class InvalidAccessTokenError extends UnauthenticatedError<'OAUTH_ACCESS_TOKEN_INVALID'> {
  constructor() {
    super('OAUTH_ACCESS_TOKEN_INVALID', 'The access token is invalid, expired or revoked.');
  }
}
