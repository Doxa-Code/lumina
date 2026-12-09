import { describe, expect, it } from 'vitest';
import type { SearchHit } from '../dto/search-dto.js';
import type { SearchIndex } from './search-index.js';
import { SearchEverything } from './search-everything.js';

const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const hit = (type: SearchHit['type'], id: string): SearchHit => ({ type, id, title: id, detail: null, at: null });

function indexAnswering(overrides: Partial<SearchIndex>) {
  const calls: string[] = [];
  const track = <T>(name: string, value: T) => async () => {
    calls.push(name);
    return value;
  };
  const index: SearchIndex = {
    traceById: track('traceById', null),
    traceBySpanId: track('traceBySpanId', null),
    endUsers: track('endUsers', []),
    errorGroups: track('errorGroups', []),
    services: track('services', []),
    requests: track('requests', []),
    logs: track('logs', []),
    ...overrides,
  };
  return { index, calls };
}

describe('SearchEverything', () => {
  it('goes straight to the trace when the term is a trace id', async () => {
    const { index, calls } = indexAnswering({ traceById: async () => hit('trace', 'a'.repeat(32)) });

    const results = await new SearchEverything(index).execute({ projectId: PROJECT, term: 'A'.repeat(32) });

    expect(results.ok && results.value.kind).toBe('trace-id');
    expect(results.ok && results.value.hits).toEqual([hit('trace', 'a'.repeat(32))]);
    expect(calls).toEqual([]);
  });

  it('finds the trace of a span id', async () => {
    const { index } = indexAnswering({ traceBySpanId: async () => hit('trace', 't1') });

    const results = await new SearchEverything(index).execute({ projectId: PROJECT, term: '00f067aa0ba902b7' });

    expect(results.ok && results.value.hits.map((found) => found.id)).toEqual(['t1']);
  });

  it('looks for end users and logs when the term is an email', async () => {
    const { index, calls } = indexAnswering({ endUsers: async () => [hit('end-user', 'ada@shop.test')] });

    const results = await new SearchEverything(index).execute({ projectId: PROJECT, term: 'ada@shop.test' });

    expect(results.ok && results.value.hits.map((found) => found.type)).toEqual(['end-user']);
    expect(calls.sort()).toEqual(['logs']);
  });

  it('looks everywhere for text, errors and end users first', async () => {
    const { index } = indexAnswering({
      logs: async () => [hit('log', 'l1')],
      requests: async () => [hit('request', 'r1')],
      services: async () => [hit('service', 'payments')],
      errorGroups: async () => [hit('error-group', 'e1')],
      endUsers: async () => [hit('end-user', 'payments-bot')],
    });

    const results = await new SearchEverything(index).execute({ projectId: PROJECT, term: 'payments' });

    expect(results.ok && results.value.hits.map((found) => found.type)).toEqual(['error-group', 'end-user', 'service', 'request', 'log']);
  });

  it('refuses a term of one character', async () => {
    const results = await new SearchEverything(indexAnswering({}).index).execute({ projectId: PROJECT, term: 'a' });

    expect(!results.ok && results.error.code).toBe('SEARCH_TERM_INVALID');
  });
});
