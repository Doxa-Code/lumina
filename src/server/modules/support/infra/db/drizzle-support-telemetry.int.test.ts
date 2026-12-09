import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DrizzleErrorGroupBriefs } from './drizzle-error-group-briefs.js';
import { DrizzleSearchIndex } from './drizzle-search-index.js';
import { DrizzleSupportTelemetry } from './drizzle-support-telemetry.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_support';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const OTHER_PROJECT = '6f1d2c3b-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-08T12:00:00Z');
const PERIOD = { from: new Date('2026-12-01T00:00:00Z'), to: NOW };
const END_USER_KEYS = ['enduser.id', 'user.id', 'enduser.email', 'user.email'];

// Raw inserts send dates and JSON as text: drizzle(sql) replaces the date serializers of the connection.
let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['spans', 'logs', 'error_groups']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.spans, ${TEST_SCHEMA}.logs, ${TEST_SCHEMA}.error_groups`);
});

interface SpanRow {
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  name?: string;
  serviceName?: string;
  statusCode?: string;
  statusMessage?: string | null;
  startTime?: Date;
  attributes?: Record<string, unknown>;
  resourceAttributes?: Record<string, unknown>;
  projectId?: string;
}

async function span(row: SpanRow) {
  const start = row.startTime ?? new Date('2026-12-08T10:00:00Z');
  await sql`
    INSERT INTO spans (trace_id, span_id, parent_span_id, project_id, service_name, name, kind, status_code, status_message,
      start_time, end_time, duration_ms, attributes, resource_attributes)
    VALUES (${row.traceId}, ${row.spanId}, ${row.parentSpanId ?? null}, ${row.projectId ?? PROJECT}, ${row.serviceName ?? 'shop'},
      ${row.name ?? 'GET /cart'}, 'SERVER', ${row.statusCode ?? 'OK'}, ${row.statusMessage ?? null},
      ${start.toISOString()}, ${new Date(start.getTime() + 250).toISOString()}, 250, ${JSON.stringify(row.attributes ?? {})}::text::jsonb,
      ${JSON.stringify(row.resourceAttributes ?? {})}::text::jsonb)`;
}

async function log(row: { body: string; attributes?: Record<string, unknown>; severityNumber?: number; traceId?: string; timestamp?: Date }) {
  await sql`
    INSERT INTO logs (project_id, trace_id, service_name, timestamp, severity_number, severity_text, body, attributes, resource_attributes)
    VALUES (${PROJECT}, ${row.traceId ?? null}, 'web', ${(row.timestamp ?? new Date('2026-12-08T10:00:00Z')).toISOString()}, ${String(row.severityNumber ?? 9)},
      'INFO', ${row.body}, ${JSON.stringify(row.attributes ?? {})}::text::jsonb, '{}'::jsonb)`;
}

const trace = (digit: string) => digit.repeat(32);

describe('DrizzleSupportTelemetry', () => {
  it('tells the requests of an end user as whole traces: the root span names it and any failed span fails it', async () => {
    await span({ traceId: trace('1'), spanId: '1'.repeat(16), name: 'POST /checkout' });
    await span({ traceId: trace('1'), spanId: '2'.repeat(16), parentSpanId: '1'.repeat(16), name: 'charge card', serviceName: 'payments',
      statusCode: 'ERROR', statusMessage: 'card declined', attributes: { 'enduser.id': 'ada-42' } });
    await span({ traceId: trace('2'), spanId: '3'.repeat(16), attributes: { 'enduser.id': 'grace-7' } });

    const requests = await new DrizzleSupportTelemetry(drizzle(sql)).requestsOf(PROJECT, { attributeKeys: END_USER_KEYS, identifier: 'ada-42' }, PERIOD, 10);

    expect(requests).toEqual([
      expect.objectContaining({ traceId: trace('1'), name: 'POST /checkout', serviceName: 'shop', failed: true, statusMessage: 'card declined', durationMs: 250 }),
    ]);
  });

  it('finds an end user named in the resource attributes, or by a numeric id', async () => {
    await span({ traceId: trace('3'), spanId: '4'.repeat(16), resourceAttributes: { 'user.email': 'ada@shop.test' } });
    await span({ traceId: trace('4'), spanId: '5'.repeat(16), attributes: { 'user.id': 42 } });
    const telemetry = new DrizzleSupportTelemetry(drizzle(sql));

    const byEmail = await telemetry.requestsOf(PROJECT, { attributeKeys: END_USER_KEYS, identifier: 'ada@shop.test' }, PERIOD, 10);
    const byNumber = await telemetry.requestsOf(PROJECT, { attributeKeys: END_USER_KEYS, identifier: '42' }, PERIOD, 10);

    expect(byEmail.map((request) => request.traceId)).toEqual([trace('3')]);
    expect(byNumber.map((request) => request.traceId)).toEqual([trace('4')]);
  });

  it('keeps to the project and the period', async () => {
    await span({ traceId: trace('5'), spanId: '6'.repeat(16), projectId: OTHER_PROJECT, attributes: { 'enduser.id': 'ada-42' } });
    await span({ traceId: trace('6'), spanId: '7'.repeat(16), startTime: new Date('2026-11-01T00:00:00Z'), attributes: { 'enduser.id': 'ada-42' } });

    const requests = await new DrizzleSupportTelemetry(drizzle(sql)).requestsOf(PROJECT, { attributeKeys: END_USER_KEYS, identifier: 'ada-42' }, PERIOD, 10);

    expect(requests).toEqual([]);
  });

  it('finds the logs of a browser session, most recent first', async () => {
    await log({ body: 'clicked pay', attributes: { 'session.id': 's-1' }, timestamp: new Date('2026-12-08T10:00:00Z') });
    await log({ body: 'payment failed', attributes: { 'session.id': 's-1' }, severityNumber: 17, timestamp: new Date('2026-12-08T10:01:00Z') });
    await log({ body: 'other tab', attributes: { 'session.id': 's-2' } });

    const found = await new DrizzleSupportTelemetry(drizzle(sql)).logsOf(PROJECT, { attributeKeys: ['session.id'], identifier: 's-1' }, PERIOD, 10);

    expect(found.map((entry) => [entry.body, entry.severityNumber])).toEqual([['payment failed', 17], ['clicked pay', 9]]);
  });

  it('lists the end users seen lately with how many of their requests failed', async () => {
    await span({ traceId: trace('7'), spanId: '8'.repeat(16), attributes: { 'enduser.id': 'ada-42' }, statusCode: 'ERROR' });
    await span({ traceId: trace('8'), spanId: '9'.repeat(16), attributes: { 'enduser.id': 'ada-42' }, startTime: new Date('2026-12-08T11:00:00Z') });
    await span({ traceId: trace('9'), spanId: 'a'.repeat(16), attributes: { 'user.email': 'grace@shop.test' }, startTime: new Date('2026-12-08T09:00:00Z') });

    const endUsers = await new DrizzleSupportTelemetry(drizzle(sql)).recentEndUsers(PROJECT, PERIOD.from, 10);

    expect(endUsers).toEqual([
      { identifier: 'ada-42', lastSeenAt: new Date('2026-12-08T11:00:00Z'), requestCount: 2, failedRequestCount: 1 },
      { identifier: 'grace@shop.test', lastSeenAt: new Date('2026-12-08T09:00:00Z'), requestCount: 1, failedRequestCount: 0 },
    ]);
  });
});

describe('DrizzleSearchIndex', () => {
  const index = () => new DrizzleSearchIndex(drizzle(sql), () => NOW);

  it('finds the trace of a span id', async () => {
    await span({ traceId: trace('b'), spanId: 'b'.repeat(16), name: 'GET /orders' });

    const hit = await index().traceBySpanId(PROJECT, 'b'.repeat(16));

    expect(hit).toMatchObject({ type: 'trace', id: trace('b'), title: 'GET /orders', detail: '1 spans' });
  });

  it('finds end users by the whole identifier or a part of it', async () => {
    await span({ traceId: trace('c'), spanId: 'c'.repeat(16), attributes: { 'user.email': 'ada@shop.test' } });

    expect((await index().endUsers(PROJECT, 'ada@shop.test', 5)).map((hit) => hit.id)).toEqual(['ada@shop.test']);
    expect((await index().endUsers(PROJECT, 'shop.te', 5)).map((hit) => hit.id)).toEqual(['ada@shop.test']);
  });

  it('takes % and _ in the text literally', async () => {
    await log({ body: 'disk 100% full' });
    await log({ body: 'disk 1000 full' });

    const hits = await index().logs(PROJECT, '100%', 5);

    expect(hits.map((hit) => hit.title)).toEqual(['disk 100% full']);
  });

  it('finds error groups by title or type', async () => {
    await sql`INSERT INTO error_groups (project_id, fingerprint, title, type, first_seen_at, last_seen_at)
      VALUES (${PROJECT}, 'f1', 'Card declined', 'PaymentError', ${NOW.toISOString()}, ${NOW.toISOString()})`;

    expect((await index().errorGroups(PROJECT, 'paymenterr', 5)).map((hit) => hit.title)).toEqual(['Card declined']);
  });
});

describe('DrizzleErrorGroupBriefs', () => {
  const briefs = () => new DrizzleErrorGroupBriefs(drizzle(sql));

  async function errorGroup(title: string) {
    const [row] = await sql<Array<{ id: string }>>`INSERT INTO error_groups (project_id, fingerprint, title, type, first_seen_at, last_seen_at, event_count, services)
      VALUES (${PROJECT}, ${title}, ${title}, 'PaymentError', ${PERIOD.from.toISOString()}, ${NOW.toISOString()}, '3', '["shop"]'::text::jsonb) RETURNING id`;
    const group = await briefs().find(PROJECT, row?.id ?? '');
    if (!group) return expect.fail('expected the error group');
    return group;
  }

  it('reads the error group with its numbers, only in its project', async () => {
    const group = await errorGroup('Card declined for order 1');

    expect(group).toMatchObject({ title: 'Card declined for order 1', occurrences: 3, services: ['shop'], status: 'active' });
    expect(await briefs().find(OTHER_PROJECT, group.id)).toBeNull();
  });

  it('finds the latest error span of the group by its message, in its services', async () => {
    const group = await errorGroup('Card declined for order 1');
    await span({ traceId: trace('d'), spanId: 'd'.repeat(16), statusCode: 'ERROR', statusMessage: 'Card declined for order 1', startTime: new Date('2026-12-08T10:00:00Z') });
    await span({ traceId: trace('e'), spanId: 'e'.repeat(16), statusCode: 'ERROR', statusMessage: 'Card declined for order 1', serviceName: 'billing', startTime: new Date('2026-12-08T11:00:00Z') });
    await span({ traceId: trace('f'), spanId: 'f'.repeat(16), statusCode: 'OK', statusMessage: 'Card declined for order 1', startTime: new Date('2026-12-08T11:30:00Z') });

    expect((await briefs().latestErrorSpan(PROJECT, group))?.traceId).toBe(trace('d'));
  });

  it('falls back to the start of the message when the numbers at its end changed', async () => {
    const group = await errorGroup('Card declined for order 1');
    await span({ traceId: trace('a'), spanId: 'a'.repeat(16), statusCode: 'ERROR', statusMessage: 'Card declined for order 2' });

    expect((await briefs().latestErrorSpan(PROJECT, group))?.traceId).toBe(trace('a'));
  });
});
