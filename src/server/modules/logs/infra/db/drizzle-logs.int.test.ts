import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LogDropRule } from '../../domain/log-drop-rule.js';
import { LogQuery } from '../../domain/log-query.js';
import { DrizzleLogDropRuleRepository } from './drizzle-log-drop-rule-repository.js';
import { DrizzleLogSearch } from './drizzle-log-search.js';
import { DrizzleLogStore } from './drizzle-log-store.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_logs';
const PROJECT = '7a1d2c3b-0000-4000-8000-000000000001';
const OTHER_PROJECT = '7a1d2c3b-0000-4000-8000-000000000002';
const ORGANIZATION = '7a1d2c3b-0000-4000-8000-0000000000aa';
const NOW = new Date('2026-12-08T12:00:00Z');
const PERIOD = { from: new Date('2026-12-08T11:00:00Z'), to: NOW };

let sql: postgres.Sql;
let search: DrizzleLogSearch;
let store: DrizzleLogStore;
let rules: DrizzleLogDropRuleRepository;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['projects', 'logs', 'log_drop_rules']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  const db = drizzle(sql);
  search = new DrizzleLogSearch(db);
  store = new DrizzleLogStore(db);
  rules = new DrizzleLogDropRuleRepository(db);
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.logs, ${TEST_SCHEMA}.log_drop_rules, ${TEST_SCHEMA}.projects`);
  for (const [id, retentionDays] of [[PROJECT, '7'], [OTHER_PROJECT, '30']]) {
    await sql`INSERT INTO projects (id, organization_id, name, slug, retention_days) VALUES (${id}, ${ORGANIZATION}, ${id}, ${id}, ${retentionDays})`;
  }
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

describe('DrizzleLogSearch.find', () => {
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

  it('answers an invalid query when Postgres refuses the regular expression', async () => {
    const query = LogQuery.parse('/(?<name>a)/');
    if (!query.ok) return; // the JavaScript engine of this machine refused it already
    const found = await search.find(PROJECT, query.value, PERIOD, { limit: 5 });
    expect(!found.ok && found.error.code).toBe('LOG_QUERY_INVALID');
  });
});

describe('DrizzleLogSearch aggregates', () => {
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

describe('DrizzleLogStore.deleteExpired', () => {
  it('deletes the logs older than the retention of their project', async () => {
    await log({ body: 'kept', minutesAgo: 6 * 24 * 60 });
    await log({ body: 'expired', minutesAgo: 8 * 24 * 60 });
    await log({ body: 'kept by a longer retention', minutesAgo: 8 * 24 * 60, project: OTHER_PROJECT });

    expect(await store.deleteExpired(NOW)).toBe(1);
    const left = await sql<{ body: string }[]>`SELECT body FROM logs ORDER BY body`;
    expect(left.map((row) => row.body)).toEqual(['kept', 'kept by a longer retention']);
  });
});

describe('DrizzleLogDropRuleRepository', () => {
  const rule = (id: string, value: string, projectId = PROJECT) =>
    LogDropRule.reconstitute({ id, projectId, kind: 'service', value, createdAt: new Date(NOW.getTime() + Number(id.slice(-1)) * 1000) });

  it('adds, lists oldest first and removes the rules of a project', async () => {
    await rules.add(rule('7a1d2c3b-0000-4000-8000-000000000002', 'b'));
    await rules.add(rule('7a1d2c3b-0000-4000-8000-000000000001', 'a'));
    await rules.add(rule('7a1d2c3b-0000-4000-8000-000000000003', 'c', OTHER_PROJECT));

    expect((await rules.listFor(PROJECT)).map((found) => found.value)).toEqual(['a', 'b']);
    expect(await rules.remove(PROJECT, '7a1d2c3b-0000-4000-8000-000000000003')).toBe(false);
    expect(await rules.remove(PROJECT, '7a1d2c3b-0000-4000-8000-000000000001')).toBe(true);
    expect((await rules.listFor(PROJECT)).map((found) => found.value)).toEqual(['b']);
  });
});
