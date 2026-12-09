import { describe, expect, it } from 'vitest';
import { type Either, right } from '../../../../../shared/either.js';
import { LogDropRule } from '../../domain/log-drop-rule.js';
import type { HistogramBucket } from '../../domain/log-histogram.js';
import type { LogField, LogQuery } from '../../domain/log-query.js';
import type { LogRecord } from '../../domain/log-record.js';
import type { LogSearchPeriod } from '../../domain/log-search-period.js';
import type { FieldValue, LogCursor, LogFieldCount, LogView } from '../dto/log-search-dto.js';
import { ApplyLogRetention } from './apply-log-retention.js';
import { DraftLogAlert } from './draft-log-alert.js';
import { GetLogHistogram } from './get-log-histogram.js';
import { IngestLogs } from './ingest-logs.js';
import { ListFieldValues } from './list-field-values.js';
import { ListLogFields } from './list-log-fields.js';
import { AddLogDropRule, ListLogDropRules, MAX_LOG_DROP_RULES, RemoveLogDropRule } from './log-drop-rules.js';
import type { LogDropRuleRepository } from './log-drop-rule-repository.js';
import type { LogReadError, LogSearch } from './log-search.js';
import type { LogStore } from './log-store.js';
import { SearchLogs } from './search-logs.js';

const NOW = new Date('2026-12-08T12:00:00Z');
const clock = { now: () => NOW };

const view = (index: number): LogView => ({
  id: `log-${index}`,
  traceId: null,
  spanId: null,
  serviceName: 'checkout',
  timestamp: new Date(NOW.getTime() - index * 1000),
  severityNumber: 9,
  severityText: 'INFO',
  body: `log ${index}`,
  attributes: {},
  resourceAttributes: {},
});

class FakeLogSearch implements LogSearch {
  calls: Array<{ query: LogQuery; period: LogSearchPeriod; page?: { limit: number; before?: LogCursor }; field?: LogField | 'severity' }> = [];

  constructor(
    private readonly logs: LogView[] = [],
    private readonly buckets: HistogramBucket[] = [],
  ) {}

  async find(_projectId: string, query: LogQuery, period: LogSearchPeriod, page: { limit: number; before?: LogCursor }): Promise<Either<LogReadError, LogView[]>> {
    this.calls.push({ query, period, page });
    return right(this.logs.slice(0, page.limit));
  }

  async histogram(_projectId: string, query: LogQuery, period: LogSearchPeriod): Promise<Either<LogReadError, HistogramBucket[]>> {
    this.calls.push({ query, period });
    return right(this.buckets);
  }

  async fieldValues(
    _projectId: string,
    query: LogQuery,
    period: LogSearchPeriod,
    field: LogField | 'severity',
  ): Promise<Either<LogReadError, { sampled: number; values: FieldValue[] }>> {
    this.calls.push({ query, period, field });
    return right({ sampled: 3, values: [{ value: 'checkout', count: 3 }] });
  }

  async fields(): Promise<LogFieldCount[]> {
    return [{ key: 'user.id', count: 2 }];
  }
}

class FakeDropRules implements LogDropRuleRepository {
  constructor(readonly rules: LogDropRule[] = []) {}

  async listFor(projectId: string) {
    return this.rules.filter((rule) => rule.projectId === projectId);
  }

  async add(rule: LogDropRule) {
    this.rules.push(rule);
  }

  async remove(projectId: string, id: string) {
    const index = this.rules.findIndex((rule) => rule.projectId === projectId && rule.id === id);
    if (index < 0) return false;
    this.rules.splice(index, 1);
    return true;
  }
}

class FakeLogStore implements LogStore {
  inserted: LogRecord[] = [];
  expiredAt: Date | null = null;

  async insert(_projectId: string, records: readonly LogRecord[]) {
    this.inserted.push(...records);
  }

  async deleteExpired(now: Date) {
    this.expiredAt = now;
    return 7;
  }
}

const dropRule = (kind: 'service' | 'node' | 'field', value: string, projectId = 'p1') =>
  LogDropRule.reconstitute({ id: `${kind}-${value}`, projectId, kind, value, createdAt: NOW });

describe('SearchLogs', () => {
  it('reads the last hour by default and gives a cursor when there are more logs', async () => {
    const search = new FakeLogSearch([view(0), view(1), view(2)]);

    const result = await new SearchLogs(search, clock).execute({ projectId: 'p1', query: 'level:error', limit: 2 });

    expect(result.ok && result.value.logs.map((log) => log.id)).toEqual(['log-0', 'log-1']);
    expect(result.ok && result.value.nextCursor).toEqual({ timestamp: view(1).timestamp, id: 'log-1' });
    expect(search.calls[0].period).toEqual({ from: new Date('2026-12-08T11:00:00Z'), to: NOW });
    expect(search.calls[0].page?.limit).toBe(3);
    expect(search.calls[0].query.clauses).toEqual([{ kind: 'severity', min: 17, max: 20, negated: false }]);
  });

  it('has no cursor on the last page', async () => {
    const result = await new SearchLogs(new FakeLogSearch([view(0)]), clock).execute({ projectId: 'p1', query: '', limit: 2 });
    expect(result.ok && result.value.nextCursor).toBeNull();
  });

  it('refuses an invalid query or period without reading logs', async () => {
    const search = new FakeLogSearch();
    const query = await new SearchLogs(search, clock).execute({ projectId: 'p1', query: '"open', limit: 2 });
    const period = await new SearchLogs(search, clock).execute({ projectId: 'p1', query: '', from: NOW, to: NOW, limit: 2 });

    expect(!query.ok && query.error.code).toBe('LOG_QUERY_INVALID');
    expect(!period.ok && period.error.code).toBe('LOG_SEARCH_PERIOD_INVALID');
    expect(search.calls).toEqual([]);
  });
});

describe('GetLogHistogram', () => {
  it('fills every bucket of the period', async () => {
    const counted = [{ start: new Date('2026-12-08T11:30:00Z'), total: 4, errors: 1, warnings: 0 }];

    const result = await new GetLogHistogram(new FakeLogSearch([], counted), clock).execute({ projectId: 'p1', query: '' });

    expect(result.ok && result.value.bucketSeconds).toBe(60);
    expect(result.ok && result.value.buckets).toHaveLength(60);
    expect(result.ok && result.value.buckets[30]).toEqual(counted[0]);
  });
});

describe('ListFieldValues', () => {
  it('counts the values of the named field among the logs of the search', async () => {
    const search = new FakeLogSearch();

    const result = await new ListFieldValues(search, clock).execute({ projectId: 'p1', query: 'checkout', field: ' service ' });

    expect(result.ok && result.value).toEqual({ field: 'service', sampled: 3, values: [{ value: 'checkout', count: 3 }] });
    expect(search.calls[0].field).toEqual({ kind: 'service' });
  });

  it('refuses a field that is not a key', async () => {
    const result = await new ListFieldValues(new FakeLogSearch(), clock).execute({ projectId: 'p1', query: '', field: 'a b' });
    expect(!result.ok && result.error.code).toBe('LOG_QUERY_INVALID');
  });
});

describe('ListLogFields', () => {
  it('lists the attribute keys of the period', async () => {
    const result = await new ListLogFields(new FakeLogSearch(), clock).execute({ projectId: 'p1' });
    expect(result.ok && result.value).toEqual([{ key: 'user.id', count: 2 }]);
  });
});

describe('log drop rules', () => {
  const ids = { next: () => 'new-rule' };

  it('adds a rule and lists it', async () => {
    const repository = new FakeDropRules();

    const added = await new AddLogDropRule(repository, ids, clock).execute({ projectId: 'p1', kind: 'service', value: ' healthcheck ' });

    expect(added.ok && added.value).toEqual({ id: 'new-rule', kind: 'service', value: 'healthcheck', createdAt: NOW });
    expect(await new ListLogDropRules(repository).execute({ projectId: 'p1' })).toEqual([
      { id: 'new-rule', kind: 'service', value: 'healthcheck', createdAt: NOW },
    ]);
  });

  it('refuses a rule the project already has', async () => {
    const repository = new FakeDropRules([dropRule('service', 'healthcheck')]);
    const added = await new AddLogDropRule(repository, ids, clock).execute({ projectId: 'p1', kind: 'service', value: 'healthcheck' });
    expect(!added.ok && added.error.code).toBe('LOG_DROP_RULE_DUPLICATE');
  });

  it('refuses more rules than the limit', async () => {
    const repository = new FakeDropRules(Array.from({ length: MAX_LOG_DROP_RULES }, (_, index) => dropRule('field', `f${index}`)));
    const added = await new AddLogDropRule(repository, ids, clock).execute({ projectId: 'p1', kind: 'field', value: 'another' });
    expect(!added.ok && added.error.code).toBe('LOG_DROP_RULES_LIMIT');
  });

  it('refuses an invalid rule', async () => {
    const added = await new AddLogDropRule(new FakeDropRules(), ids, clock).execute({ projectId: 'p1', kind: 'field', value: 'a b' });
    expect(!added.ok && added.error.code).toBe('LOG_DROP_RULE_INVALID');
  });

  it('removes a rule of the project only', async () => {
    const repository = new FakeDropRules([dropRule('service', 'a'), dropRule('service', 'b', 'p2')]);

    const removed = await new RemoveLogDropRule(repository).execute({ projectId: 'p1', id: 'service-a' });
    const other = await new RemoveLogDropRule(repository).execute({ projectId: 'p1', id: 'service-b' });

    expect(removed.ok).toBe(true);
    expect(!other.ok && other.error.code).toBe('LOG_DROP_RULE_NOT_FOUND');
    expect(repository.rules).toHaveLength(1);
  });
});

describe('IngestLogs', () => {
  const record = (serviceName: string, body = 'paid'): LogRecord => ({
    serviceName,
    serviceNamespace: null,
    traceId: null,
    spanId: null,
    timestamp: NOW,
    observedTimestamp: NOW,
    severityNumber: 9,
    severityText: 'INFO',
    body,
    attributes: {},
    resourceAttributes: {},
  });

  it('stores structured logs after the drop rules of the project', async () => {
    const store = new FakeLogStore();
    const rules = new FakeDropRules([dropRule('service', 'healthcheck'), dropRule('field', 'password')]);

    const result = await new IngestLogs(rules, store).execute({
      projectId: 'p1',
      records: [record('checkout', '{"msg":"paid","password":"x"}'), record('healthcheck')],
    });

    expect(result).toEqual({ stored: 1, dropped: 1 });
    expect(store.inserted).toHaveLength(1);
    expect(store.inserted[0].attributes).toEqual({ msg: 'paid' });
  });

  it('writes nothing when every log was dropped', async () => {
    const store = new FakeLogStore();
    const result = await new IngestLogs(new FakeDropRules([dropRule('service', 'checkout')]), store).execute({ projectId: 'p1', records: [record('checkout')] });
    expect(result).toEqual({ stored: 0, dropped: 1 });
    expect(store.inserted).toEqual([]);
  });
});

describe('ApplyLogRetention', () => {
  it('deletes the expired logs as of now', async () => {
    const store = new FakeLogStore();
    expect(await new ApplyLogRetention(store, clock).execute()).toEqual({ deleted: 7 });
    expect(store.expiredAt).toEqual(NOW);
  });
});

describe('DraftLogAlert', () => {
  it('translates the search into alert filters', () => {
    const draft = new DraftLogAlert().execute({ query: 'service:checkout /x/' });
    expect(draft.ok && draft.value).toEqual({ filters: [{ field: 'serviceName', operator: '=', value: 'checkout' }], untranslated: ['/x/'] });
  });

  it('refuses an invalid search', () => {
    const draft = new DraftLogAlert().execute({ query: '"open' });
    expect(!draft.ok && draft.error.code).toBe('LOG_QUERY_INVALID');
  });
});
