import { NotFoundError, ValidationError } from '../../../../../shared/app-error.js';
import { type Either, isLeft, left, right } from '../../../../../shared/either.js';
import type { Clock } from '../../../../kernel/application/usecases/clock.js';
import { AuthorizationCode } from '../../domain/authorization-code.js';
import { type McpScope, McpScopes } from '../../domain/mcp-scopes.js';
import type { OAuthClient } from '../../domain/oauth-client.js';
import type { AuthorizationAnswer, AuthorizationRequest, AuthorizationReview } from '../dto/mcp-dto.js';
import type { AuthorizationCodeRepository, OAuthClientRepository, TokenSecrets } from './mcp-ports.js';

/** A PKCE challenge is the base64url SHA-256 of the verifier: 43 characters. Longer ones are tolerated, never shorter. */
const MIN_CODE_CHALLENGE_LENGTH = 43;
const MAX_CODE_CHALLENGE_LENGTH = 128;

export class OAuthClientNotFoundError extends NotFoundError<'OAUTH_CLIENT_NOT_FOUND'> {
  constructor() {
    super('OAUTH_CLIENT_NOT_FOUND', 'No OAuth client is registered with this client id.');
  }
}

/** The code must never go to an address the client did not register, so this error is shown, never redirected. */
export class RedirectUriNotRegisteredError extends ValidationError<'OAUTH_REDIRECT_URI_NOT_REGISTERED'> {
  constructor() {
    super('OAUTH_REDIRECT_URI_NOT_REGISTERED', 'The redirect URI is not one the client registered.');
  }
}

export class InvalidAuthorizationRequestError extends ValidationError<'OAUTH_AUTHORIZATION_REQUEST_INVALID'> {
  constructor(parameter: 'responseType' | 'codeChallenge' | 'codeChallengeMethod') {
    super('OAUTH_AUTHORIZATION_REQUEST_INVALID', `The authorization request parameter ${parameter} is invalid.`, { parameter });
  }
}

export type AuthorizationRequestError = OAuthClientNotFoundError | RedirectUriNotRegisteredError | InvalidAuthorizationRequestError;

/** The client of a request it is safe to answer: known, sending to a URI it registered, with the code flow and PKCE S256. */
async function checkedClient(clients: OAuthClientRepository, request: AuthorizationRequest): Promise<Either<AuthorizationRequestError, OAuthClient>> {
  const client = await clients.findById(request.clientId);
  if (!client) return left(new OAuthClientNotFoundError());
  if (!client.acceptsRedirectUri(request.redirectUri)) return left(new RedirectUriNotRegisteredError());
  if (request.responseType !== 'code') return left(new InvalidAuthorizationRequestError('responseType'));
  if (request.codeChallengeMethod !== 'S256') return left(new InvalidAuthorizationRequestError('codeChallengeMethod'));
  const { length } = request.codeChallenge;
  if (length < MIN_CODE_CHALLENGE_LENGTH || length > MAX_CODE_CHALLENGE_LENGTH) return left(new InvalidAuthorizationRequestError('codeChallenge'));
  return right(client);
}

/** The redirect URI with the answer added to the query it already has. */
function answerAt(redirectUri: string, answer: Record<string, string | null>): AuthorizationAnswer {
  const url = new URL(redirectUri);
  for (const [name, value] of Object.entries(answer)) if (value !== null) url.searchParams.set(name, value);
  return { redirectTo: url.toString() };
}

/** What the consent screen shows: who is asking and for what. */
export class ReviewAuthorizationRequest {
  constructor(private readonly clients: OAuthClientRepository) {}

  async execute(request: AuthorizationRequest): Promise<Either<AuthorizationRequestError, AuthorizationReview>> {
    const client = await checkedClient(this.clients, request);
    if (isLeft(client)) return client;
    return right({ clientName: client.value.name, redirectUri: request.redirectUri, scopes: McpScopes.parse(request.scope).list });
  }
}

/** The user allowed the client: a code goes back to it, for the scopes requested that the user kept. */
export class ApproveAuthorization {
  constructor(
    private readonly clients: OAuthClientRepository,
    private readonly codes: AuthorizationCodeRepository,
    private readonly secrets: TokenSecrets,
    private readonly clock: Clock,
  ) {}

  async execute(input: { userId: string; request: AuthorizationRequest; grantedScopes: McpScope[] }): Promise<Either<AuthorizationRequestError, AuthorizationAnswer>> {
    const { request } = input;
    const client = await checkedClient(this.clients, request);
    if (isLeft(client)) return client;
    const code = this.secrets.generate();
    await this.codes.save(
      AuthorizationCode.issue({
        codeHash: this.secrets.hash(code),
        clientId: client.value.id,
        userId: input.userId,
        redirectUri: request.redirectUri,
        codeChallenge: request.codeChallenge,
        scopes: McpScopes.parse(request.scope).narrowTo(input.grantedScopes),
        now: this.clock.now(),
      }),
    );
    return right(answerAt(request.redirectUri, { code, state: request.state }));
  }
}

/** The user refused: the client learns it, at the address it registered. */
export class DenyAuthorization {
  constructor(private readonly clients: OAuthClientRepository) {}

  async execute(request: AuthorizationRequest): Promise<Either<AuthorizationRequestError, AuthorizationAnswer>> {
    const client = await checkedClient(this.clients, request);
    if (isLeft(client)) return client;
    return right(answerAt(request.redirectUri, { error: 'access_denied', state: request.state }));
  }
}
