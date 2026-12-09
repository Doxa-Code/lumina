import type { RequestHandler, Response } from 'express';
import type { ApiKeyCredential } from '../../db/drizzle-api-key-credentials.js';
import { extractApiKeyFromHeader, hashApiKey } from '../auth/api-key.js';

export type ApiKeyPermission = 'ingest' | 'read';

interface ApiKeyCredentials {
  findByHash(keyHash: string): Promise<ApiKeyCredential | null>;
  touch(id: string, at: Date): Promise<void>;
}

/**
 * Lets a request through only with an API key of the project that has the permission (or `admin`).
 * `ingest` keys may sit in a browser, so they never read data: reading needs a `read` key.
 */
export function requireApiKey(credentials: ApiKeyCredentials, permission: ApiKeyPermission, now: () => Date = () => new Date()): RequestHandler {
  return (req, res, next) => {
    const key = extractApiKeyFromHeader(req.headers.authorization, req.header('x-api-key'));
    if (!key) {
      res.status(401).json({ error: 'API key required: send it in x-api-key or as a Bearer token.' });
      return;
    }
    hashApiKey(key)
      .then((hash) => credentials.findByHash(hash))
      .then(async (credential) => {
        if (!credential || (credential.expiresAt && credential.expiresAt <= now())) {
          res.status(401).json({ error: 'Invalid or expired API key.' });
          return;
        }
        if (!credential.permissions.includes(permission) && !credential.permissions.includes('admin')) {
          res.status(403).json({ error: `The API key needs the ${permission} permission.` });
          return;
        }
        res.locals.apiKeyProjectId = credential.projectId;
        await credentials.touch(credential.id, now());
        next();
      })
      .catch(next);
  };
}

/** The project of the API key that requireApiKey let through. */
export const projectOfApiKey = (res: Response): string => String(res.locals.apiKeyProjectId);
