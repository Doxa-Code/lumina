import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { callProcedure } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from '../../application/usecases/ask-assistant.js';
import type { AssistantSources } from '../../application/usecases/assistant-ports.js';
import { AzureLanguageModel, UnavailableLanguageModel } from './language-model/azure-language-model.js';
import { createAssistantRouter } from './trpc/assistant-router.js';

async function serve(handler: Parameters<typeof createServer>[1]) {
  const server = createServer(handler).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, close: () => server.close() };
}

describe('AzureLanguageModel', () => {
  it('posts the chat to the v1 chat completions API with the api-key header and answers the text', async () => {
    let received: { path: string | undefined; key: string | undefined; body: string } | null = null;
    const azure = await serve((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        received = { path: req.url, key: req.headers['api-key'] as string | undefined, body };
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { content: ' Hello! ' } }] }));
      });
    });

    const answer = await new AzureLanguageModel({ endpoint: azure.url, apiKey: 'key-1', model: 'gpt-test' }).complete([{ role: 'user', content: 'Hi' }]);
    azure.close();

    expect(answer).toEqual({ ok: true, value: 'Hello!' });
    const { path, key, body } = received ?? expect.fail('expected the request');
    expect({ path, key }).toEqual({ path: '/openai/v1/chat/completions', key: 'key-1' });
    expect(JSON.parse(body)).toMatchObject({ model: 'gpt-test', messages: [{ role: 'user', content: 'Hi' }] });
  });

  it('fails on an error status, an empty answer or no connection', async () => {
    const limited = await serve((_req, res) => res.writeHead(429).end());
    const empty = await serve((_req, res) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { content: '' } }] })));

    expect(await new AzureLanguageModel({ endpoint: limited.url, apiKey: 'k', model: 'm' }).complete([])).toMatchObject({ ok: false, error: { code: 'ASSISTANT_FAILED', params: { reason: 'HTTP 429' } } });
    expect(await new AzureLanguageModel({ endpoint: empty.url, apiKey: 'k', model: 'm' }).complete([])).toMatchObject({ ok: false, error: { params: { reason: 'empty answer' } } });
    limited.close();
    empty.close();
    expect(await new AzureLanguageModel({ endpoint: 'http://127.0.0.1:1', apiKey: 'k', model: 'm' }).complete([])).toMatchObject({ ok: false, error: { code: 'ASSISTANT_FAILED' } });
  });
});

describe('assistant router', () => {
  const sources: AssistantSources = {
    errorGroup: async () => expect.fail('not asked'),
    runbooksFor: async () => [],
    timeline: async () => expect.fail('not asked'),
  };
  const off = new UnavailableLanguageModel();
  const appRouter = router({
    assistant: createAssistantRouter({
      getAssistantStatus: new GetAssistantStatus(off),
      explainErrorGroup: new ExplainErrorGroup(sources, off),
      summarizeTimeline: new SummarizeTimeline(sources, off),
    }),
  });

  it('says the assistant is off, and answers 422 when asked anyway', async () => {
    expect((await callProcedure(appRouter, 'assistant.status', undefined)).data).toEqual({ available: false });

    const answer = await callProcedure(appRouter, 'assistant.summarizeTimeline', { kind: 'end-user', identifier: 'ada' }, { mutation: true });
    expect(answer.status).toBe(422);
    expect(answer.appError).toMatchObject({ code: 'ASSISTANT_UNAVAILABLE' });
  });
});
