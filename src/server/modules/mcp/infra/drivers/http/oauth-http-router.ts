import express, { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type { AppError } from '../../../../../../shared/app-error.js';
import type { Either } from '../../../../../../shared/either.js';
import type { McpTokens } from '../../../application/dto/mcp-dto.js';
import type { ExchangeAuthorizationCode, RefreshMcpTokens } from '../../../application/usecases/issue-mcp-tokens.js';
import type { RegisterOAuthClient } from '../../../application/usecases/register-oauth-client.js';
import { MCP_SCOPES } from '../../../domain/mcp-scopes.js';
import { CLIENT_AUTHENTICATIONS } from '../../../domain/oauth-client.js';
import { MCP_PATH, OAUTH_AUTHORIZE_PATH } from '../../../../../../shared/mcp-paths.js';

const GRANT_TYPES = ['authorization_code', 'refresh_token'];

export interface OAuthHttpUseCases {
  /** Public address of Tracklime: the issuer, and the base of every endpoint it announces. */
  appUrl: string;
  registerOAuthClient: RegisterOAuthClient;
  exchangeAuthorizationCode: ExchangeAuthorizationCode;
  refreshMcpTokens: RefreshMcpTokens;
}

/** The metadata of the MCP server as a protected resource (RFC 9728): where a client learns how to get a token. */
export const protectedResourceMetadataUrl = (appUrl: string) => `${appUrl}/.well-known/oauth-protected-resource${MCP_PATH}`;

const registrationSchema = z.object({
  redirect_uris: z.array(z.string()).default([]),
  client_name: z.string().nullish(),
  token_endpoint_auth_method: z.string().nullish(),
});

const tokenSchema = z.discriminatedUnion('grant_type', [
  z.object({ grant_type: z.literal('authorization_code'), code: z.string().min(1), code_verifier: z.string().min(1), redirect_uri: z.string().min(1) }),
  z.object({ grant_type: z.literal('refresh_token'), refresh_token: z.string().min(1) }),
]);

/** An OAuth error answer: `error` is the code of the RFC, `error_description` says why in English. */
function sendOAuthError(res: Response, status: number, error: string, description: string): void {
  res.status(status).set('Cache-Control', 'no-store').json({ error, error_description: description });
}

/** Basic credentials are form-encoded (RFC 6749, 2.3.1); a malformed one is no credential at all. */
function formDecoded(value: string): string | null {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

/** Who the client says it is: HTTP Basic (client_secret_basic) first, then the form (client_secret_post or a public client). */
function clientCredentials(req: Request): { clientId: string; clientSecret: string | null } | null {
  const basic = /^Basic\s+(.+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (basic) {
    const decoded = Buffer.from(basic, 'base64').toString('utf8');
    const separator = decoded.indexOf(':');
    const clientId = separator < 0 ? null : formDecoded(decoded.slice(0, separator));
    const clientSecret = separator < 0 ? null : formDecoded(decoded.slice(separator + 1));
    return clientId && clientSecret !== null ? { clientId, clientSecret } : null;
  }
  const body = req.body as Record<string, unknown>;
  if (typeof body.client_id !== 'string' || body.client_id === '') return null;
  return { clientId: body.client_id, clientSecret: typeof body.client_secret === 'string' ? body.client_secret : null };
}

function sendTokens(res: Response, result: Either<AppError, McpTokens>): void {
  if (!result.ok) {
    if (result.error.code === 'OAUTH_CLIENT_AUTHENTICATION_FAILED') {
      res.set('WWW-Authenticate', 'Basic realm="tracklime"');
      sendOAuthError(res, 401, 'invalid_client', result.error.message);
      return;
    }
    sendOAuthError(res, 400, 'invalid_grant', result.error.message);
    return;
  }
  const { accessToken, refreshToken, expiresInSeconds, scope } = result.value;
  res.set('Cache-Control', 'no-store').set('Pragma', 'no-cache').json({ access_token: accessToken, token_type: 'Bearer', expires_in: expiresInSeconds, refresh_token: refreshToken, scope });
}

/**
 * The OAuth 2.1 authorization server the MCP server relies on: discovery (RFC 8414 and RFC 9728), dynamic client
 * registration (RFC 7591) and the token endpoint (authorization code with PKCE, and refresh token).
 */
export function createOAuthHttpRouter(useCases: OAuthHttpUseCases): Router {
  const { appUrl } = useCases;
  const oauthRouter = Router();
  const protectedResource = {
    resource: `${appUrl}${MCP_PATH}`,
    authorization_servers: [appUrl],
    scopes_supported: [...MCP_SCOPES],
    bearer_methods_supported: ['header'],
    resource_name: 'Tracklime',
  };

  // The consent screen is a page of the app: no other site may frame it and trick a click on Allow (clickjacking).
  oauthRouter.get(OAUTH_AUTHORIZE_PATH, (_req, res, next) => {
    res.set('X-Frame-Options', 'DENY').set('Content-Security-Policy', "frame-ancestors 'none'");
    next();
  });

  oauthRouter.get('/.well-known/oauth-authorization-server', (_req, res) => {
    res.json({
      issuer: appUrl,
      authorization_endpoint: `${appUrl}${OAUTH_AUTHORIZE_PATH}`,
      token_endpoint: `${appUrl}/oauth/token`,
      registration_endpoint: `${appUrl}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: GRANT_TYPES,
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: [...CLIENT_AUTHENTICATIONS],
      scopes_supported: [...MCP_SCOPES],
    });
  });

  oauthRouter.get(['/.well-known/oauth-protected-resource', `/.well-known/oauth-protected-resource${MCP_PATH}`], (_req, res) => {
    res.json(protectedResource);
  });

  oauthRouter.post('/oauth/register', (req, res, next) => {
    const metadata = registrationSchema.safeParse(req.body ?? {});
    if (!metadata.success) {
      sendOAuthError(res, 400, 'invalid_client_metadata', 'The client metadata is not valid JSON of RFC 7591.');
      return;
    }
    const { redirect_uris, client_name, token_endpoint_auth_method } = metadata.data;
    useCases.registerOAuthClient
      .execute({ name: client_name ?? null, redirectUris: redirect_uris, authentication: token_endpoint_auth_method ?? null })
      .then((registered) => {
        if (!registered.ok) {
          const error = registered.error.params.field === 'redirect_uris' ? 'invalid_redirect_uri' : 'invalid_client_metadata';
          sendOAuthError(res, 400, error, registered.error.message);
          return;
        }
        const { clientId, clientSecret, name, redirectUris, authentication, createdAt } = registered.value;
        res.status(201).set('Cache-Control', 'no-store').json({
          client_id: clientId,
          client_id_issued_at: Math.floor(createdAt.getTime() / 1000),
          ...(clientSecret === null ? {} : { client_secret: clientSecret, client_secret_expires_at: 0 }),
          client_name: name,
          redirect_uris: redirectUris,
          token_endpoint_auth_method: authentication,
          grant_types: GRANT_TYPES,
          response_types: ['code'],
        });
      })
      .catch(next);
  });

  oauthRouter.post('/oauth/token', express.urlencoded({ extended: false }), (req, res, next) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!GRANT_TYPES.includes(String(body.grant_type))) {
      sendOAuthError(res, 400, 'unsupported_grant_type', 'Only authorization_code and refresh_token are supported.');
      return;
    }
    const grant = tokenSchema.safeParse(body);
    if (!grant.success) {
      sendOAuthError(res, 400, 'invalid_request', `Missing or invalid: ${grant.error.issues.map((issue) => issue.path.join('.')).join(', ')}.`);
      return;
    }
    const client = clientCredentials(req);
    if (!client) {
      res.set('WWW-Authenticate', 'Basic realm="tracklime"');
      sendOAuthError(res, 401, 'invalid_client', 'The client did not say who it is.');
      return;
    }
    const issued =
      grant.data.grant_type === 'authorization_code'
        ? useCases.exchangeAuthorizationCode.execute({ ...client, code: grant.data.code, codeVerifier: grant.data.code_verifier, redirectUri: grant.data.redirect_uri })
        : useCases.refreshMcpTokens.execute({ ...client, refreshToken: grant.data.refresh_token });
    issued.then((tokens) => sendTokens(res, tokens)).catch(next);
  });

  return oauthRouter;
}
