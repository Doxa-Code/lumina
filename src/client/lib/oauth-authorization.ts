import type { RouterInputs } from './trpc';

export type AuthorizationRequest = RouterInputs['mcp']['reviewAuthorization'];

/** The OAuth authorization request an MCP client sent the browser with, read from the query of /oauth/authorize. */
export function authorizationRequestFrom(query: URLSearchParams): AuthorizationRequest {
  return {
    clientId: query.get('client_id') ?? '',
    redirectUri: query.get('redirect_uri') ?? '',
    responseType: query.get('response_type') ?? '',
    codeChallenge: query.get('code_challenge') ?? '',
    codeChallengeMethod: query.get('code_challenge_method') ?? '',
    scope: query.get('scope'),
    state: query.get('state'),
  };
}

/** Where to go after signing in: only a path of this app, never another site (`//host` or `/\host` would be one). */
export function safeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}

export const loginPathFor = (next: string) => `/login?next=${encodeURIComponent(next)}`;
