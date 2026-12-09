import express from 'express';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compressResponses, createWebAppRouter } from './web-delivery.js';

const BIG_TEXT = 'console.log("tracklime");\n'.repeat(400);
let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'tracklime-web-'));
  await mkdir(path.join(root, 'assets'));
  await writeFile(path.join(root, 'index.html'), '<!doctype html><div id="root"></div>');
  await writeFile(path.join(root, 'assets', 'index-DX4yBbRj.js'), BIG_TEXT);
  await writeFile(path.join(root, 'favicon.svg'), '<svg/>');
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

async function get(pathname: string) {
  const app = express();
  app.use(compressResponses());
  app.get('/api/big', (_req, res) => res.json({ text: BIG_TEXT }));
  app.get('/api/stream', (_req, res) => {
    res.type('text/event-stream').send(`data: ${BIG_TEXT}\n\n`);
  });
  app.use(createWebAppRouter(root));
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, { headers: { 'accept-encoding': 'gzip' } });
  const body = await response.text();
  server.close();
  return { status: response.status, encoding: response.headers.get('content-encoding'), cache: response.headers.get('cache-control'), body };
}

describe('web delivery', () => {
  it('compresses API answers and scripts for clients that accept it', async () => {
    expect((await get('/api/big')).encoding).toBe('gzip');
    expect(await get('/assets/index-DX4yBbRj.js')).toMatchObject({ status: 200, encoding: 'gzip', body: BIG_TEXT });
  });

  it('leaves event streams alone, so each event reaches the client as soon as it is written', async () => {
    expect((await get('/api/stream')).encoding).toBeNull();
  });

  it('lets browsers keep the hashed assets for a year, since a new build gives them new names', async () => {
    expect((await get('/assets/index-DX4yBbRj.js')).cache).toBe('public, max-age=31536000, immutable');
  });

  it('makes browsers check the page again on each visit, so a deploy shows up at once', async () => {
    expect(await get('/')).toMatchObject({ status: 200, cache: 'no-cache' });
    expect(await get('/traces/abc')).toMatchObject({ status: 200, cache: 'no-cache', body: '<!doctype html><div id="root"></div>' });
    expect((await get('/favicon.svg')).cache).toBe('public, max-age=0');
  });

  it('answers 404 for an asset of an older build instead of the page, so the client knows to reload', async () => {
    expect((await get('/assets/index-OLDBUILD.js')).status).toBe(404);
  });
});
