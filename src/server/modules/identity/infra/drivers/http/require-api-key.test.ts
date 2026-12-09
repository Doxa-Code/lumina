import express from 'express';
import { describe, expect, it } from 'vitest';
import type { ApiKeyCredential } from '../../db/drizzle-api-key-credentials.js';
import { hashApiKey } from '../auth/api-key.js';
import { projectOfApiKey, requireApiKey } from './require-api-key.js';

const KEY = 'obs_reader';

async function serve(credential: Partial<ApiKeyCredential> | null, permission: 'ingest' | 'read') {
  const hash = await hashApiKey(KEY);
  const touched: string[] = [];
  const credentials = {
    findByHash: async (keyHash: string) =>
      keyHash === hash && credential ? { id: 'k1', projectId: 'p1', permissions: ['read'], expiresAt: null, ...credential } : null,
    touch: async (id: string) => {
      touched.push(id);
    },
  };
  const app = express();
  app.get('/probe', requireApiKey(credentials, permission, () => new Date('2026-12-08T12:00:00Z')), (_req, res) => {
    res.json({ projectId: projectOfApiKey(res) });
  });
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const call = async (headers: Record<string, string>) => {
    const response = await fetch(`http://127.0.0.1:${port}/probe`, { headers });
    return { status: response.status, body: await response.json() };
  };
  return { call, touched, close: () => server.close() };
}

describe('requireApiKey', () => {
  it('lets a key with the permission through, with its project', async () => {
    const { call, touched, close } = await serve({}, 'read');

    expect(await call({ 'x-api-key': KEY })).toEqual({ status: 200, body: { projectId: 'p1' } });
    expect(await call({ authorization: `Bearer ${KEY}` })).toEqual({ status: 200, body: { projectId: 'p1' } });
    expect(touched).toEqual(['k1', 'k1']);
    close();
  });

  it('answers 401 without a key or with an unknown or expired one', async () => {
    const missing = await serve({}, 'read');
    expect((await missing.call({})).status).toBe(401);
    expect((await missing.call({ 'x-api-key': 'obs_other' })).status).toBe(401);
    missing.close();

    const expired = await serve({ expiresAt: new Date('2026-12-01T00:00:00Z') }, 'read');
    expect((await expired.call({ 'x-api-key': KEY })).status).toBe(401);
    expired.close();
  });

  it('answers 403 to a key without the permission; admin has them all', async () => {
    const ingestOnly = await serve({ permissions: ['ingest'] }, 'read');
    expect((await ingestOnly.call({ 'x-api-key': KEY })).status).toBe(403);
    ingestOnly.close();

    const admin = await serve({ permissions: ['admin'] }, 'read');
    expect((await admin.call({ 'x-api-key': KEY })).status).toBe(200);
    admin.close();
  });
});
