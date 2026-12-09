import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DrizzleTracingTelemetry } from './drizzle-tracing-telemetry.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_tracing';
const PROJECT = '7a2e3c4d-0000-4000-8000-000000000001';
const OTHER_PROJECT = '7a2e3c4d-0000-4000-8000-000000000002';
const PERIOD = { from: new Date('2026-12-08T00:00:00Z'), to: new Date('2026-12-08T12:00:00Z') };

// Raw inserts send dates and JSON as text: drizzle(sql) replaces the date serializers of the connection.
let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['spans', 'logs']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.spans, ${TEST_SCHEMA}.logs`);
});

interface SpanRow {
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  serviceName: string;
  statusCode?: string;
  durationMs?: number;
  startTime?: Date;
  projectId?: string;
}

async function span(row: SpanRow) {
  const start = row.startTime ?? new Date('2026-12-08T10:00:00Z');
  const duration = row.durationMs ?? 100;
  await sql`
    INSERT INTO spans (trace_id, span_id, parent_span_id, project_id, service_name, name, kind, status_code,
      start_time, end_time, duration_ms)
    VALUES (${row.traceId}, ${row.spanId}, ${row.parentSpanId ?? null}, ${row.projectId ?? PROJECT}, ${row.serviceName},
      'work', 'SERVER', ${row.statusCode ?? 'OK'}, ${start.toISOString()}, ${new Date(start.getTime() + duration).toISOString()}, ${duration})`;
}

interface LogRow {
  body: string;
  traceId: string | null;
  spanId: string | null;
  timestamp: Date;
  projectId?: string;
}

async function log(row: LogRow) {
  await sql`
    INSERT INTO logs (project_id, trace_id, span_id, service_name, timestamp, severity_number, severity_text, body, attributes)
    VALUES (${row.projectId ?? PROJECT}, ${row.traceId}, ${row.spanId}, 'shop', ${row.timestamp.toISOString()}, '13',
      'WARN', ${row.body}, ${JSON.stringify({ attempt: 2 })}::text::jsonb)`;
}

const trace = (digit: string) => digit.repeat(32);
const spanId = (digit: string) => digit.repeat(16);
const telemetry = () => new DrizzleTracingTelemetry(drizzle(sql));

describe('DrizzleTracingTelemetry.tallies', () => {
  it('counts the calls from the service of each parent span to the service of its child', async () => {
    await span({ traceId: trace('1'), spanId: spanId('1'), serviceName: 'shop' });
    await span({ traceId: trace('1'), spanId: spanId('2'), parentSpanId: spanId('1'), serviceName: 'payments', durationMs: 40 });
    await span({ traceId: trace('1'), spanId: spanId('3'), parentSpanId: spanId('1'), serviceName: 'payments', durationMs: 60, statusCode: 'ERROR' });
    await span({ traceId: trace('1'), spanId: spanId('4'), parentSpanId: spanId('2'), serviceName: 'payments', durationMs: 5 });

    const tallies = await telemetry().tallies(PROJECT, PERIOD);

    expect(tallies).toEqual(
      expect.arrayContaining([
        { callerService: 'shop', calleeService: 'payments', callCount: 2, errorCount: 1, totalDurationMs: 100 },
        { callerService: 'payments', calleeService: 'payments', callCount: 1, errorCount: 0, totalDurationMs: 5 },
      ]),
    );
    expect(tallies).toHaveLength(2);
  });

  it('links a child only to the parent of its own trace and project', async () => {
    await span({ traceId: trace('2'), spanId: spanId('5'), serviceName: 'shop' });
    await span({ traceId: trace('3'), spanId: spanId('5'), serviceName: 'mail' });
    await span({ traceId: trace('3'), spanId: spanId('6'), parentSpanId: spanId('5'), serviceName: 'payments' });
    await span({ traceId: trace('3'), spanId: spanId('5'), serviceName: 'other', projectId: OTHER_PROJECT });

    const tallies = await telemetry().tallies(PROJECT, PERIOD);

    expect(tallies.map((tally) => [tally.callerService, tally.calleeService])).toEqual([['mail', 'payments']]);
  });

  it('counts only the calls that started in the period, leaving out root spans', async () => {
    await span({ traceId: trace('4'), spanId: spanId('7'), serviceName: 'shop', startTime: new Date('2026-12-07T10:00:00Z') });
    await span({ traceId: trace('4'), spanId: spanId('8'), parentSpanId: spanId('7'), serviceName: 'payments', startTime: new Date('2026-12-07T10:00:01Z') });
    await span({ traceId: trace('5'), spanId: spanId('9'), serviceName: 'shop' });

    expect(await telemetry().tallies(PROJECT, PERIOD)).toEqual([]);
  });
});

describe('DrizzleTracingTelemetry.of', () => {
  it('answers the logs of the span, oldest first, at most the limit', async () => {
    await log({ body: 'second', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:02Z') });
    await log({ body: 'first', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:01Z') });
    await log({ body: 'third', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:03Z') });

    const found = await telemetry().of(PROJECT, trace('6'), spanId('a'), 2);

    expect(found).toEqual([
      {
        id: expect.any(String),
        traceId: trace('6'),
        spanId: spanId('a'),
        serviceName: 'shop',
        timestamp: new Date('2026-12-08T10:00:01Z'),
        severityNumber: 13,
        severityText: 'WARN',
        body: 'first',
        attributes: { attempt: 2 },
      },
      expect.objectContaining({ body: 'second' }),
    ]);
  });

  it('leaves out logs of other spans, other traces, other projects and logs without a span', async () => {
    const at = new Date('2026-12-08T10:00:00Z');
    await log({ body: 'other span', traceId: trace('7'), spanId: spanId('c'), timestamp: at });
    await log({ body: 'other trace', traceId: trace('8'), spanId: spanId('b'), timestamp: at });
    await log({ body: 'other project', traceId: trace('7'), spanId: spanId('b'), timestamp: at, projectId: OTHER_PROJECT });
    await log({ body: 'whole trace', traceId: trace('7'), spanId: null, timestamp: at });

    expect(await telemetry().of(PROJECT, trace('7'), spanId('b'), 10)).toEqual([]);
  });
});
