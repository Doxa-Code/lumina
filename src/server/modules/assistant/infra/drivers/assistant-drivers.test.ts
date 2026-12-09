import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { callProcedure, TEST_MEMBER_CONTEXT } from '../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { right } from '../../../../../shared/either.js';
import { router } from '../../../../kernel/infra/drivers/trpc/trpc.js';
import { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from '../../application/usecases/ask-assistant.js';
import type { AssistantSources, LanguageModel, ProjectTools } from '../../application/usecases/assistant-ports.js';
import { AskProjectAssistant } from '../../application/usecases/ask-project-assistant.js';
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

describe('AzureLanguageModel.converse', () => {
  async function azureAnswering(message: Record<string, unknown>) {
    const bodies: Array<Record<string, unknown>> = [];
    const azure = await serve((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        bodies.push(JSON.parse(body) as Record<string, unknown>);
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message }] }));
      });
    });
    return { model: new AzureLanguageModel({ endpoint: azure.url, apiKey: 'k', model: 'gpt-test' }), bodies, close: azure.close };
  }

  const TOOL = { name: 'errors_list', description: 'The error groups.', parameters: { type: 'object', properties: {} } };

  it('offers the tools as functions and answers the tool calls of the model', async () => {
    const azure = await azureAnswering({ content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'errors_list', arguments: '{"status":"active"}' } }] });

    const turn = await azure.model.converse([{ role: 'user', content: 'Errors?' }], [TOOL]);
    azure.close();

    expect(turn).toEqual({ ok: true, value: { text: '', toolCalls: [{ id: 'c1', name: 'errors_list', arguments: '{"status":"active"}' }] } });
    expect(azure.bodies[0]).toMatchObject({
      model: 'gpt-test',
      tool_choice: 'auto',
      tools: [{ type: 'function', function: { name: 'errors_list', description: 'The error groups.', parameters: { type: 'object', properties: {} } } }],
    });
  });

  it('sends the earlier tool calls and their results in the wire format, and answers the text', async () => {
    const azure = await azureAnswering({ content: ' Two errors grew. ' });

    const turn = await azure.model.converse(
      [
        { role: 'user', content: 'Errors?' },
        { role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'errors_list', arguments: '{}' }] },
        { role: 'tool', toolCallId: 'c1', content: '[]' },
      ],
      [TOOL],
      'none',
    );
    azure.close();

    expect(turn).toEqual({ ok: true, value: { text: 'Two errors grew.', toolCalls: [] } });
    expect(azure.bodies[0]).toMatchObject({
      tool_choice: 'none',
      messages: [
        { role: 'user', content: 'Errors?' },
        { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'errors_list', arguments: '{}' } }] },
        { role: 'tool', tool_call_id: 'c1', content: '[]' },
      ],
    });
  });

  it('sends no tools when there are none, and fails on an answer without text or tool calls', async () => {
    const azure = await azureAnswering({ content: '' });

    expect(await azure.model.converse([{ role: 'user', content: 'Hi' }], [])).toMatchObject({ ok: false, error: { code: 'ASSISTANT_FAILED', params: { reason: 'empty answer' } } });
    azure.close();
    expect(azure.bodies[0]).not.toHaveProperty('tools');
    expect(azure.bodies[0]).not.toHaveProperty('tool_choice');
  });
});

const NO_TOOLS: ProjectTools = { catalog: [], run: async () => expect.fail('no tool runs') };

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
      askProjectAssistant: new AskProjectAssistant(off, { now: () => new Date() }),
    }, () => NO_TOOLS),
  });

  it('says the assistant is off, and answers 422 when asked anyway', async () => {
    expect((await callProcedure(appRouter, 'assistant.status', undefined)).data).toEqual({ available: false });

    const answer = await callProcedure(appRouter, 'assistant.summarizeTimeline', { kind: 'end-user', identifier: 'ada' }, { mutation: true });
    expect(answer.status).toBe(422);
    expect(answer.appError).toMatchObject({ code: 'ASSISTANT_UNAVAILABLE' });
  });

  it('answers a question about the project with the tools of the request, as the member who asked', async () => {
    const asked: Array<{ projectName: string | undefined }> = [];
    const model: LanguageModel = {
      available: true,
      complete: async () => expect.fail('not asked'),
      converse: async (messages) => right({ text: `You asked: ${messages.at(-1)?.content}`, toolCalls: [] }),
    };
    const askingRouter = router({
      assistant: createAssistantRouter(
        {
          getAssistantStatus: new GetAssistantStatus(model),
          explainErrorGroup: new ExplainErrorGroup(sources, model),
          summarizeTimeline: new SummarizeTimeline(sources, model),
          askProjectAssistant: new AskProjectAssistant(model, { now: () => new Date() }),
        },
        (context) => {
          asked.push({ projectName: context.project?.name });
          return NO_TOOLS;
        },
      ),
    });

    const answer = await callProcedure(askingRouter, 'assistant.ask', { messages: [{ role: 'user', content: 'Errors today?' }] }, { mutation: true, context: TEST_MEMBER_CONTEXT });

    expect(answer).toMatchObject({ status: 200, data: { text: 'You asked: Errors today?', consulted: [] } });
    expect(asked).toEqual([{ projectName: 'Shop' }]);
  });

  it('answers 400 for an empty question', async () => {
    const answer = await callProcedure(appRouter, 'assistant.ask', { messages: [] }, { mutation: true, context: TEST_MEMBER_CONTEXT });

    expect(answer.status).toBe(400);
  });
});
