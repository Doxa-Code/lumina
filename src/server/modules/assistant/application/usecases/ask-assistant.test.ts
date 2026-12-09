import { describe, expect, it } from 'vitest';
import { NotFoundError } from '../../../../../shared/app-error.js';
import { left, right } from '../../../../../shared/either.js';
import type { AssistantErrorGroup, ChatMessage } from '../../domain/assistant-prompt.js';
import { AssistantFailedError, AssistantUnavailableError } from './assistant-errors.js';
import type { AssistantSources, LanguageModel } from './assistant-ports.js';
import { ExplainErrorGroup, GetAssistantStatus, SummarizeTimeline } from './ask-assistant.js';

const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const GROUP_ID = '6f1d2c3b-0000-4000-8000-0000000000e1';
const GROUP: AssistantErrorGroup = {
  title: 'card declined',
  type: null,
  status: 'active',
  services: ['shop'],
  occurrences: 1,
  firstSeenAt: new Date('2026-12-08T10:00:00Z'),
  lastSeenAt: new Date('2026-12-08T10:00:00Z'),
  latestOccurrence: null,
};

class MissingError extends NotFoundError<'ERROR_GROUPS_NOT_FOUND'> {}

const sources: AssistantSources = {
  errorGroup: async (_projectId, id) => (id === GROUP_ID ? right(GROUP) : left(new MissingError('ERROR_GROUPS_NOT_FOUND', 'missing'))),
  runbooksFor: async () => [{ title: 'Payments', body: 'Call the PSP' }],
  timeline: async ({ identifier }) =>
    right({ identifier, from: new Date(0), to: new Date(0), summary: { requestCount: 0, failedRequestCount: 0, errorLogCount: 0, services: [] }, entries: [] }),
};

function model(answer: Awaited<ReturnType<LanguageModel['complete']>> = right('## What happened')) {
  const asked: ChatMessage[][] = [];
  const languageModel: LanguageModel = {
    available: true,
    complete: async (messages) => {
      asked.push([...messages]);
      return answer;
    },
    converse: async () => expect.fail('not asked'),
  };
  return { languageModel, asked };
}

describe('ExplainErrorGroup', () => {
  it('asks the model with the error group and its runbooks, and answers its text', async () => {
    const { languageModel, asked } = model();

    const answer = await new ExplainErrorGroup(sources, languageModel).execute({ projectId: PROJECT, errorGroupId: GROUP_ID });

    expect(answer).toEqual({ ok: true, value: { text: '## What happened' } });
    expect(asked[0]?.[1]?.content).toContain('Runbook "Payments"');
  });

  it('answers not found for an error group the project does not have, without asking the model', async () => {
    const { languageModel, asked } = model();

    const answer = await new ExplainErrorGroup(sources, languageModel).execute({ projectId: PROJECT, errorGroupId: '6f1d2c3b-0000-4000-8000-0000000000e2' });

    expect(!answer.ok && answer.error.code).toBe('ERROR_GROUPS_NOT_FOUND');
    expect(asked).toEqual([]);
  });

  it('answers the failure of the model', async () => {
    const { languageModel } = model(left(new AssistantFailedError('HTTP 429')));

    const answer = await new ExplainErrorGroup(sources, languageModel).execute({ projectId: PROJECT, errorGroupId: GROUP_ID });

    expect(!answer.ok && answer.error.code).toBe('ASSISTANT_FAILED');
  });
});

describe('SummarizeTimeline and GetAssistantStatus', () => {
  const off: LanguageModel = { available: false, complete: async () => left(new AssistantUnavailableError()), converse: async () => left(new AssistantUnavailableError()) };

  it('says the assistant is off when no model is configured', async () => {
    expect(new GetAssistantStatus(off).execute()).toEqual({ available: false });
    const answer = await new SummarizeTimeline(sources, off).execute({ projectId: PROJECT, kind: 'end-user', identifier: 'ada' });
    expect(!answer.ok && answer.error.code).toBe('ASSISTANT_UNAVAILABLE');
  });

  it('summarizes the timeline of the end user', async () => {
    const { languageModel, asked } = model(right('They could not pay.'));

    const answer = await new SummarizeTimeline(sources, languageModel).execute({ projectId: PROJECT, kind: 'end-user', identifier: 'ada' });

    expect(answer.ok && answer.value.text).toBe('They could not pay.');
    expect(asked[0]?.[1]?.content).toContain('Subject: ada');
  });
});
