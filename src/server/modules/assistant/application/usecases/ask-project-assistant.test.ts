import { describe, expect, it } from 'vitest';
import { left, right } from '../../../../../shared/either.js';
import type { ChatMessage, ToolCall } from '../../domain/assistant-prompt.js';
import type { ConversationMessage } from '../../domain/project-conversation.js';
import { AssistantFailedError, AssistantUnavailableError } from './assistant-errors.js';
import type { LanguageModel, ModelTurn, ProjectTools, ToolChoice } from './assistant-ports.js';
import { AskProjectAssistant } from './ask-project-assistant.js';

const NOW = new Date('2026-12-09T12:00:00Z');
const clock = { now: () => NOW };
const PROJECT = { name: 'Shop', environment: 'production' };
const QUESTION: ConversationMessage[] = [{ role: 'user', content: 'Which errors grew today?' }];

const call = (id: string, name: string, args = '{}'): ToolCall => ({ id, name, arguments: args });
const answer = (text: string): ModelTurn => ({ text, toolCalls: [] });

/** A model that plays the given turns in order, and records what it was asked. */
function scriptedModel(turns: Array<Awaited<ReturnType<LanguageModel['converse']>>>) {
  const asked: Array<{ messages: ChatMessage[]; tools: string[]; toolChoice: ToolChoice }> = [];
  const model: LanguageModel = {
    available: true,
    complete: async () => right(''),
    converse: async (messages, tools, toolChoice = 'auto') => {
      asked.push({ messages: [...messages], tools: tools.map((tool) => tool.name), toolChoice });
      return turns[asked.length - 1] ?? right(answer('done'));
    },
  };
  return { model, asked };
}

function projectTools(results: Record<string, string> = {}) {
  const ran: ToolCall[] = [];
  const tools: ProjectTools = {
    catalog: [
      { name: 'errors_list', description: 'The error groups.', parameters: { type: 'object', properties: {} } },
      { name: 'traces_stats', description: 'Request stats.', parameters: { type: 'object', properties: {} } },
    ],
    run: async (toolCall) => {
      ran.push(toolCall);
      return toolCall.name in results ? { ok: true, content: results[toolCall.name] ?? '' } : { ok: false, content: '{"error":"UNKNOWN_TOOL"}' };
    },
  };
  return { tools, ran };
}

describe('AskProjectAssistant', () => {
  it('answers straight away when the model needs no tool, offering it the tools of the project', async () => {
    const { model, asked } = scriptedModel([right(answer('Nothing grew.'))]);

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools: projectTools().tools });

    expect(result).toEqual({ ok: true, value: { text: 'Nothing grew.', consulted: [] } });
    expect(asked[0]?.tools).toEqual(['errors_list', 'traces_stats']);
    expect(asked[0]?.messages[0]?.content).toContain('project "Shop"');
    expect(asked[0]?.messages.at(-1)).toEqual({ role: 'user', content: 'Which errors grew today?' });
  });

  it('runs the tools the model asks for and gives it the results, then answers with what was consulted', async () => {
    const { model, asked } = scriptedModel([
      right({ text: '', toolCalls: [call('c1', 'errors_list', '{"status":"active"}'), call('c2', 'traces_stats')] }),
      right({ text: '', toolCalls: [call('c3', 'errors_list', '{"page":2}')] }),
      right(answer('**card declined** grew.')),
    ]);
    const { tools, ran } = projectTools({ errors_list: '{"groups":[]}', traces_stats: '{"requests":3}' });

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools });

    expect(result).toEqual({ ok: true, value: { text: '**card declined** grew.', consulted: ['errors_list', 'traces_stats'] } });
    expect(ran.map((toolCall) => toolCall.id)).toEqual(['c1', 'c2', 'c3']);
    expect(asked[1]?.messages.slice(-3)).toEqual([
      { role: 'assistant', content: '', toolCalls: [call('c1', 'errors_list', '{"status":"active"}'), call('c2', 'traces_stats')] },
      { role: 'tool', toolCallId: 'c1', content: '<telemetry>\n{"groups":[]}\n</telemetry>' },
      { role: 'tool', toolCallId: 'c2', content: '<telemetry>\n{"requests":3}\n</telemetry>' },
    ]);
  });

  it('gives the model a failed tool as a result too, so it can try another way', async () => {
    const { model, asked } = scriptedModel([right({ text: '', toolCalls: [call('c1', 'logs_search')] }), right(answer('I could not read the logs.'))]);

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools: projectTools().tools });

    expect(result).toEqual({ ok: true, value: { text: 'I could not read the logs.', consulted: ['logs_search'] } });
    expect(asked[1]?.messages.at(-1)).toEqual({ role: 'tool', toolCallId: 'c1', content: '<telemetry>\n{"error":"UNKNOWN_TOOL"}\n</telemetry>' });
  });

  it('runs at most 8 tools at once and tells the model the rest were not run', async () => {
    const calls = Array.from({ length: 10 }, (_, index) => call(`c${index}`, 'errors_list'));
    const { model, asked } = scriptedModel([right({ text: '', toolCalls: calls }), right(answer('ok'))]);
    const { tools, ran } = projectTools({ errors_list: '[]' });

    await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools });

    expect(ran).toHaveLength(8);
    expect(asked[1]?.messages.at(-1)).toEqual({ role: 'tool', toolCallId: 'c9', content: '<telemetry>\n{"error":"NOT_RUN","message":"At most 8 tools run at once: ask again for this one."}\n</telemetry>' });
  });

  it('after 6 rounds of tools, asks the model to answer with what it found, without tools', async () => {
    const rounds = Array.from({ length: 6 }, (_, index) => right({ text: '', toolCalls: [call(`c${index}`, 'errors_list')] }));
    const { model, asked } = scriptedModel([...rounds, right(answer('Partial answer.'))]);

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools: projectTools({ errors_list: '[]' }).tools });

    expect(result).toEqual({ ok: true, value: { text: 'Partial answer.', consulted: ['errors_list'] } });
    expect(asked).toHaveLength(7);
    expect(asked[6]?.toolChoice).toBe('none');
  });

  it('answers the failure of the model', async () => {
    const { model } = scriptedModel([left(new AssistantFailedError('HTTP 429'))]);

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: QUESTION, tools: projectTools().tools });

    expect(!result.ok && result.error.code).toBe('ASSISTANT_FAILED');
  });

  it('refuses an invalid conversation without asking the model', async () => {
    const { model, asked } = scriptedModel([]);

    const result = await new AskProjectAssistant(model, clock).execute({ project: PROJECT, messages: [{ role: 'user', content: ' ' }], tools: projectTools().tools });

    expect(!result.ok && result.error.code).toBe('ASSISTANT_QUESTION_INVALID');
    expect(asked).toEqual([]);
  });

  it('says the assistant is off when no model is configured', async () => {
    const off: LanguageModel = { available: false, complete: async () => left(new AssistantUnavailableError()), converse: async () => left(new AssistantUnavailableError()) };

    const result = await new AskProjectAssistant(off, clock).execute({ project: PROJECT, messages: QUESTION, tools: projectTools().tools });

    expect(!result.ok && result.error.code).toBe('ASSISTANT_UNAVAILABLE');
  });
});
