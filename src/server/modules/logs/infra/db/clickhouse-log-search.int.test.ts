import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openTestTelemetryDatabase, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { LogQuery } from '../../domain/log-query.js';
import { ClickHouseLogSearch } from './clickhouse-log-search.js';
import { ClickHouseLogStore } from './clickhouse-log-store.js';

const PROJECT = '7a1d2c3b-0000-4000-8000-000000000001';
const OTHER_PROJECT = '7a1d2c3b-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-08T12:00:00Z');
const PERIOD = { from: new Date('2026-12-08T11:00:00Z'), to: NOW };

let database: TestTelemetryDatabase;
let search: ClickHouseLogSearch;
let store: ClickHouseLogStore;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('logs');
  search = new ClickHouseLogSearch(database.telemetry);
  store = new ClickHouseLogStore(database.telemetry);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
});

interface Row {
  body: string;
  service?: string;
  severity?: number;
  minutesAgo?: number;
  attributes?: Record<string, unknown>;
  resource?: Record<string, unknown>;
  traceId?: string | null;
  project?: string;
}

async function log(row: Row) {
  const timestamp = new Date(NOW.getTime() - (row.minutesAgo ?? 10) * 60_000);
  await store.insert(row.project ?? PROJECT, [
    {
      serviceName: row.service ?? 'checkout',
      serviceNamespace: null,
      traceId: row.traceId ?? null,
      spanId: null,
      timestamp,
      observedTimestamp: timestamp,
      severityNumber: row.severity ?? 9,
      severityText: 'INFO',
      body: row.body,
      attributes: row.attributes ?? {},
      resourceAttributes: row.resource ?? {},
    },
  ]);
}

async function bodiesFor(text: string): Promise<string[]> {
  const query = LogQuery.parse(text);
  if (!query.ok) throw new Error(`invalid query ${text}`);
  const found = await search.find(PROJECT, query.value, PERIOD, { limit: 50 });
  if (!found.ok) throw new Error(found.error.code);
  return found.value.map((found) => found.body ?? '').sort();
}

describe('ClickHouseLogSearch.find', () => {
  beforeEach(async () => {
    await log({ body: 'payment declined', service: 'checkout', severity: 17, attributes: { 'http.status_code': 502, 'user.id': 'u-1' } });
    await log({ body: 'payment accepted', service: 'checkout', severity: 9, attributes: { 'http.status_code': 200, order: { id: 7 } } });
    await log({ body: 'GET /health', service: 'gateway', severity: 5, attributes: { 'http.status_code': '200' }, resource: { 'host.name': 'node-1' } });
    await log({ body: 'slow query 100%', service: 'db', severity: 13, traceId: 'a'.repeat(32) });
    await log({ body: 'too old', minutesAgo: 120 });
    await log({ body: 'other project', project: OTHER_PROJECT });
  });

  it('lists the logs of the project inside the period, newest first', async () => {
    expect(await bodiesFor('')).toEqual(['GET /health', 'payment accepted', 'payment declined', 'slow query 100%']);
  });

  it('finds words in the message or in the attributes, any case, with wildcards escaped', async () => {
    expect(await bodiesFor('PAYMENT')).toEqual(['payment accepted', 'payment declined']);
    expect(await bodiesFor('u-1')).toEqual(['payment declined']);
    expect(await bodiesFor('100%')).toEqual(['slow query 100%']);
    expect(await bodiesFor('1_0')).toEqual([]);
  });

  it('runs regular expressions over the message', async () => {
    expect(await bodiesFor('/^payment (declined|failed)$/')).toEqual(['payment declined']);
  });

  it('compares attributes by equality, typed or as text, and by number', async () => {
    expect(await bodiesFor('http.status_code:200')).toEqual(['GET /health', 'payment accepted']);
    expect(await bodiesFor('http.status_code>=500')).toEqual(['payment declined']);
    expect(await bodiesFor('http.status_code<300')).toEqual(['GET /health', 'payment accepted']);
  });

  it('reads nested attributes by path', async () => {
    expect(await bodiesFor('order.id:7')).toEqual(['payment accepted']);
    expect(await bodiesFor('order.id>5')).toEqual(['payment accepted']);
  });

  it('reads resource attributes', async () => {
    expect(await bodiesFor('host.name:node-1')).toEqual(['GET /health']);
  });

  it('keeps the logs without the attribute when it is excluded', async () => {
    expect(await bodiesFor('-http.status_code:200')).toEqual(['payment declined', 'slow query 100%']);
    expect(await bodiesFor('user.id!=u-1')).toEqual(['GET /health', 'payment accepted', 'slow query 100%']);
  });

  it('checks whether a field exists', async () => {
    expect(await bodiesFor('user.id:*')).toEqual(['payment declined']);
    expect(await bodiesFor('trace_id:*')).toEqual(['slow query 100%']);
    expect(await bodiesFor('-trace_id:*')).toEqual(['GET /health', 'payment accepted', 'payment declined']);
  });

  it('filters by service, level and trace', async () => {
    expect(await bodiesFor('service:gateway')).toEqual(['GET /health']);
    expect(await bodiesFor('level>=warn')).toEqual(['payment declined', 'slow query 100%']);
    expect(await bodiesFor(`trace_id:${'A'.repeat(32)}`)).toEqual(['slow query 100%']);
  });

  it('matches a field against a regular expression', async () => {
    expect(await bodiesFor('service:/^check/')).toEqual(['payment accepted', 'payment declined']);
  });

  it('pages with a cursor', async () => {
    const all = LogQuery.empty();
    const first = await search.find(PROJECT, all, PERIOD, { limit: 2 });
    const firstPage = first.ok ? first.value : [];
    const last = firstPage[firstPage.length - 1];
    const second = await search.find(PROJECT, all, PERIOD, { limit: 10, before: { timestamp: last.timestamp, id: last.id } });

    expect(firstPage).toHaveLength(2);
    expect(second.ok && second.value).toHaveLength(2);
    expect(second.ok && second.value.some((log) => firstPage.some((seen) => seen.id === log.id))).toBe(false);
  });

  it('answers an invalid query when ClickHouse refuses the regular expression (RE2 has no lookahead)', async () => {
    const query = LogQuery.parse('/(?=a)b/');
    expect(query.ok).toBe(true);
    if (!query.ok) return;
    const found = await search.find(PROJECT, query.value, PERIOD, { limit: 5 });
    expect(!found.ok && found.error.code).toBe('LOG_QUERY_INVALID');
  });
});

describe('ClickHouseLogSearch aggregates', () => {
  it('counts the logs of each bucket with errors and warnings apart', async () => {
    await log({ body: 'a', severity: 17, minutesAgo: 10 });
    await log({ body: 'b', severity: 13, minutesAgo: 10 });
    await log({ body: 'c', severity: 9, minutesAgo: 30 });

    const buckets = await search.histogram(PROJECT, LogQuery.empty(), PERIOD, 60);

    expect(buckets.ok && buckets.value).toEqual([
      { start: new Date('2026-12-08T11:30:00Z'), total: 1, errors: 0, warnings: 0 },
      { start: new Date('2026-12-08T11:50:00Z'), total: 2, errors: 1, warnings: 1 },
    ]);
  });

  it('counts the values of a field among the logs of the search', async () => {
    await log({ body: 'a', service: 'checkout', severity: 17 });
    await log({ body: 'b', service: 'checkout', severity: 9 });
    await log({ body: 'c', service: 'gateway', severity: 9 });

    const services = await search.fieldValues(PROJECT, LogQuery.empty(), PERIOD, { kind: 'service' }, 100, 10);
    const levels = await search.fieldValues(PROJECT, LogQuery.empty(), PERIOD, 'severity', 100, 10);

    expect(services.ok && services.value).toEqual({ sampled: 3, values: [{ value: 'checkout', count: 2 }, { value: 'gateway', count: 1 }] });
    expect(levels.ok && levels.value.values).toEqual([{ value: 'info', count: 2 }, { value: 'error', count: 1 }]);
  });

  it('lists the attribute keys of the period, most frequent first', async () => {
    await log({ body: 'a', attributes: { 'user.id': 1, route: '/a' }, resource: { 'host.name': 'n' } });
    await log({ body: 'b', attributes: { 'user.id': 2 } });

    expect(await search.fields(PROJECT, PERIOD, 100, 10)).toEqual([
      { key: 'user.id', count: 2 },
      { key: 'host.name', count: 1 },
      { key: 'route', count: 1 },
    ]);
  });
});
