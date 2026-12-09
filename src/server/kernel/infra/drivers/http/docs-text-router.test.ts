import express from 'express';
import { describe, expect, it } from 'vitest';
import { DOCS_ORIGIN_SENTINEL } from '../../../../../shared/docs-origin.js';
import { createDocsTextRouter } from './docs-text-router.js';

const FILES = {
  '/llms.txt': `# Tracklime\n\n- [Queries](${DOCS_ORIGIN_SENTINEL}/docs/queries.md)\n`,
  '/docs/queries.md': '# Queries\n',
};

async function get(path: string, headers: Record<string, string> = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(createDocsTextRouter(async () => FILES));
  app.use((_req, res) => res.status(404).send('next'));
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, { headers });
  server.close();
  return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
}

describe('docs text router', () => {
  it('serves a file of the docs as plain text (markdown that browsers show rather than download), with the links pointed at the origin of the request', async () => {
    const answer = await get('/llms.txt', { 'x-forwarded-proto': 'https' });

    expect(answer.status).toBe(200);
    expect(answer.type).toBe('text/plain; charset=utf-8');
    expect(answer.body).toMatch(/^# Tracklime\n\n- \[Queries\]\(https:\/\/127\.0\.0\.1:\d+\/docs\/queries\.md\)\n$/);
  });

  it('serves the markdown version of a page', async () => {
    expect(await get('/docs/queries.md')).toMatchObject({ status: 200, body: '# Queries\n' });
  });

  it('lets any other path through', async () => {
    expect(await get('/docs/queries')).toMatchObject({ status: 404, body: 'next' });
  });
});
