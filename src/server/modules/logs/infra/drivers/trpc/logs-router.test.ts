import { describe, expect, it } from 'vitest';
import { right } from '../../../../../../shared/either.js';
import { callProcedure } from '../../../../../kernel/infra/drivers/trpc/procedure-caller.js';
import { router } from '../../../../../kernel/infra/drivers/trpc/trpc.js';
import { DraftLogAlert } from '../../../application/usecases/draft-log-alert.js';
import { GetLogHistogram } from '../../../application/usecases/get-log-histogram.js';
import { ListFieldValues } from '../../../application/usecases/list-field-values.js';
import { ListLogFields } from '../../../application/usecases/list-log-fields.js';
import { AddLogDropRule, ListLogDropRules, RemoveLogDropRule } from '../../../application/usecases/log-drop-rules.js';
import type { LogDropRuleRepository } from '../../../application/usecases/log-drop-rule-repository.js';
import type { LogSearch } from '../../../application/usecases/log-search.js';
import { SearchLogs } from '../../../application/usecases/search-logs.js';
import { createLogsModuleRouter } from './logs-router.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };

function setup() {
  const search: LogSearch = {
    find: async () => right([]),
    histogram: async () => right([]),
    fieldValues: async () => right({ sampled: 0, values: [] }),
    fields: async () => [],
  };
  const rules: LogDropRuleRepository = { listFor: async () => [], add: async () => {}, remove: async () => false };
  return router({
    logs: createLogsModuleRouter({
      searchLogs: new SearchLogs(search, clock),
      getLogHistogram: new GetLogHistogram(search, clock),
      listFieldValues: new ListFieldValues(search, clock),
      listLogFields: new ListLogFields(search, clock),
      listLogDropRules: new ListLogDropRules(rules),
      addLogDropRule: new AddLogDropRule(rules, { next: () => 'r1' }, clock),
      removeLogDropRule: new RemoveLogDropRule(rules),
      draftLogAlert: new DraftLogAlert(),
    }),
  });
}

describe('logs router', () => {
  it('answers a search of the current project', async () => {
    const answer = await callProcedure(setup(), 'logs.search', { query: 'level:error' });

    expect(answer.status).toBe(200);
    expect(answer.data).toMatchObject({ logs: [], nextCursor: null });
  });

  it('answers 400 with LOG_QUERY_INVALID for a broken search', async () => {
    const answer = await callProcedure(setup(), 'logs.search', { query: '"open' });

    expect(answer.status).toBe(400);
    expect(answer.appError).toMatchObject({ code: 'LOG_QUERY_INVALID', params: { reason: 'quote-unterminated' } });
  });

  it('answers 404 when removing a drop rule the project does not have', async () => {
    const answer = await callProcedure(setup(), 'logs.removeDropRule', { id: '7a1d2c3b-0000-4000-8000-000000000001' }, { mutation: true });

    expect(answer.status).toBe(404);
    expect(answer.appError).toMatchObject({ code: 'LOG_DROP_RULE_NOT_FOUND' });
  });
});
