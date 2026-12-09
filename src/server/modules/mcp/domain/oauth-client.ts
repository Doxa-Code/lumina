import { ValidationError } from '../../../../shared/app-error.js';
import { type Either, left, right } from '../../../../shared/either.js';

/** How a client proves who it is at the token endpoint: a public client by PKCE alone, a confidential one also by its secret. */
export const CLIENT_AUTHENTICATIONS = ['none', 'client_secret_post', 'client_secret_basic'] as const;
export type ClientAuthentication = (typeof CLIENT_AUTHENTICATIONS)[number];

const MAX_REDIRECT_URIS = 10;
const MAX_REDIRECT_URI_LENGTH = 2000;
const MAX_NAME_LENGTH = 100;
const DEFAULT_NAME = 'MCP client';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
/** Schemes that would run or show content in place of sending the code back to the client. */
const UNSAFE_SCHEMES = new Set(['javascript:', 'data:', 'file:', 'vbscript:', 'blob:', 'about:']);

export class InvalidOAuthClientError extends ValidationError<'OAUTH_CLIENT_METADATA_INVALID'> {
  constructor(field: 'redirect_uris' | 'client_name' | 'token_endpoint_auth_method') {
    super('OAUTH_CLIENT_METADATA_INVALID', `The client metadata field ${field} is invalid.`, { field });
  }
}

/** What a client sends to register itself (RFC 7591), in the words of the domain. */
export interface OAuthClientMetadata {
  name: string | null;
  redirectUris: string[];
  authentication: string;
}

export interface OAuthClientSnapshot {
  id: string;
  name: string;
  redirectUris: string[];
  authentication: ClientAuthentication;
  /** Only a confidential client has one. */
  secretHash: string | null;
  createdAt: Date;
}

/**
 * Where the code may be sent: https anywhere, http only back to the same machine (RFC 8252), or the private-use
 * scheme of a desktop app. Never a fragment, never a scheme that runs content.
 */
function isRedirectUri(value: string): boolean {
  if (value.length > MAX_REDIRECT_URI_LENGTH || !URL.canParse(value)) return false;
  const uri = new URL(value);
  if (uri.hash !== '' || value.includes('#') || UNSAFE_SCHEMES.has(uri.protocol)) return false;
  if (uri.protocol === 'http:') return LOOPBACK_HOSTS.has(uri.hostname);
  return uri.protocol === 'https:' || /^[a-z][a-z0-9+.-]*:$/.test(uri.protocol);
}

const isClientAuthentication = (value: string): value is ClientAuthentication => (CLIENT_AUTHENTICATIONS as readonly string[]).includes(value);

/** An application that registered itself to connect to Tracklime over MCP, such as Claude or an IDE. */
export class OAuthClient {
  private constructor(private readonly props: OAuthClientSnapshot) {}

  /** The secret hash is kept only for a confidential client; a public one has none. */
  static register(id: string, metadata: OAuthClientMetadata, secretHash: string | null, now: Date): Either<InvalidOAuthClientError, OAuthClient> {
    const { redirectUris, authentication } = metadata;
    if (redirectUris.length === 0 || redirectUris.length > MAX_REDIRECT_URIS || !redirectUris.every(isRedirectUri)) {
      return left(new InvalidOAuthClientError('redirect_uris'));
    }
    if (!isClientAuthentication(authentication)) return left(new InvalidOAuthClientError('token_endpoint_auth_method'));
    const name = metadata.name?.trim() || DEFAULT_NAME;
    if (name.length > MAX_NAME_LENGTH) return left(new InvalidOAuthClientError('client_name'));
    return right(
      new OAuthClient({
        id,
        name,
        redirectUris: [...new Set(redirectUris)],
        authentication,
        secretHash: OAuthClient.needsSecret(authentication) ? secretHash : null,
        createdAt: now,
      }),
    );
  }

  /** Whether a client registering with this method gets a secret. */
  static needsSecret(authentication: string): boolean {
    return authentication !== 'none';
  }

  static restore(snapshot: OAuthClientSnapshot): OAuthClient {
    return new OAuthClient({ ...snapshot, redirectUris: [...snapshot.redirectUris] });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get isConfidential(): boolean {
    return this.props.authentication !== 'none';
  }

  /** Compared exactly, so a code never goes to an address the client did not register. */
  acceptsRedirectUri(redirectUri: string): boolean {
    return this.props.redirectUris.includes(redirectUri);
  }

  /** A public client needs no secret: PKCE proves it is the one that asked for the code. */
  authenticates(secretHash: string | null): boolean {
    return !this.isConfidential || (secretHash !== null && secretHash === this.props.secretHash);
  }

  snapshot(): OAuthClientSnapshot {
    return { ...this.props, redirectUris: [...this.props.redirectUris] };
  }
}
