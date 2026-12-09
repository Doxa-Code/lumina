import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql as clickHouseSql } from './clickhouse-sql.js';
import { copyTelemetry } from './postgres-telemetry-copy.js';
import { logRow, openTestTelemetryDatabase, type TestTelemetryDatabase } from './telemetry-test-database.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_telemetry_copy';
const PROJECT = '2a3b4c5d-0000-4000-8000-000000000001';
const SINCE = new Date('2026-11-09T00:00:00Z');

let sql: postgres.Sql;
let database: TestTelemetryDatabase;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  // Without the foreign keys: the copy reads these tables only.
  for (const table of ['spans', 'logs', 'metrics']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING DEFAULTS)`);
  }
  database = await openTestTelemetryDatabase('telemetry_copy');
});

afterAll(async () => {
  await database.drop();
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.spans, ${TEST_SCHEMA}.logs, ${TEST_SCHEMA}.metrics`);
  await database.truncate();

  await sql`
    INSERT INTO spans (trace_id, span_id, parent_span_id, project_id, service_name, service_version, name, kind, status_code,
      status_message, start_time, end_time, duration_ms, attributes, resource_attributes, events)
    VALUES
      (${'a'.repeat(32)}, ${'1'.repeat(16)}, NULL, ${PROJECT}, 'shop', '2.0.0', 'POST /checkout', 'SERVER', 'ERROR', 'card declined',
        '2026-12-08T10:00:00Z', '2026-12-08T10:00:00.250Z', 250, ${'{"http":{"route":"/checkout"},"enduser.id":"ada"}'}::text::jsonb,
        ${'{"service.name":"shop"}'}::text::jsonb, ${'[{"name":"exception","attributes":{"exception.message":"declined"}}]'}::text::jsonb),
      (${'b'.repeat(32)}, ${'2'.repeat(16)}, NULL, ${PROJECT}, 'shop', NULL, 'GET /old', 'SERVER', 'OK', NULL,
        '2026-11-01T10:00:00Z', '2026-11-01T10:00:01Z', 1000, '{}'::jsonb, '{}'::jsonb, '[]'::jsonb)`;
  await sql`
    INSERT INTO logs (project_id, trace_id, service_name, timestamp, severity_number, severity_text, body, attributes)
    VALUES (${PROJECT}, ${'a'.repeat(32)}, 'shop', '2026-12-08T10:00:00Z', '17', 'ERROR', 'card declined', ${'{"order.id":7}'}::text::jsonb)`;
  await sql`
    INSERT INTO metrics (project_id, service_name, metric_name, metric_type, timestamp, value_int, histogram_buckets)
    VALUES (${PROJECT}, 'shop', 'orders', 'COUNTER', '2026-12-08T10:00:00Z', 7, NULL),
      (${PROJECT}, 'shop', 'latency', 'HISTOGRAM', '2026-12-08T10:00:00Z', NULL, ${'[{"bound":10,"count":2}]'}::text::jsonb)`;
});

const copy = () => copyTelemetry({ postgres: sql, telemetry: database.telemetry, since: SINCE, batchSize: 1 });

describe('copyTelemetry', () => {
  it('copies the spans, logs and metrics recorded since the moment, keeping their ids and what they carry', async () => {
    expect(await copy()).toEqual({ spans: 1, logs: 1, metrics: 2 });

    const [span] = await database.telemetry.rows<Record<string, unknown>>(clickHouseSql`
      SELECT id, parent_span_id, service_version, status_message, start_time, duration_ms, attribute_values, events FROM spans`);
    const [{ id: spanId } = { id: '' }] = await sql<Array<{ id: string }>>`SELECT id FROM spans WHERE parent_span_id IS NULL AND name = 'POST /checkout'`;
    expect(span).toMatchObject({
      id: spanId,
      parent_span_id: '',
      service_version: '2.0.0',
      status_message: 'card declined',
      start_time: '2026-12-08T10:00:00.000Z',
      duration_ms: 250,
      attribute_values: { 'http.route': '/checkout', 'enduser.id': 'ada', 'service.name': 'shop' },
    });
    expect(JSON.parse(String(span?.events))).toEqual([{ name: 'exception', attributes: { 'exception.message': 'declined' } }]);

    const [log] = await database.telemetry.rows<Record<string, unknown>>(clickHouseSql`SELECT severity_number, body, attribute_values FROM logs`);
    expect(log).toEqual({ severity_number: 17, body: 'card declined', attribute_values: { 'order.id': '7' } });

    const metrics = await database.telemetry.rows<Record<string, unknown>>(clickHouseSql`
      SELECT metric_name, value, histogram_buckets FROM metrics ORDER BY metric_name`);
    expect(metrics).toEqual([
      { metric_name: 'latency', value: null, histogram_buckets: '[{"bound":10,"count":2}]' },
      { metric_name: 'orders', value: 7, histogram_buckets: '' },
    ]);
  });

  it('copies again without doubling a row, and leaves alone what was ingested into ClickHouse', async () => {
    await database.telemetry.insert('logs', [logRow({ projectId: PROJECT, body: 'ingested', timestamp: new Date('2026-12-09T10:00:00Z') })]);

    await copy();
    await copy();

    const logs = await database.telemetry.rows<{ body: string }>(clickHouseSql`SELECT body FROM logs ORDER BY body`);
    expect(logs.map((log) => log.body)).toEqual(['card declined', 'ingested']);
    const [spans] = await database.telemetry.rows<{ n: number }>(clickHouseSql`SELECT count() AS n FROM spans`);
    expect(Number(spans?.n)).toBe(1);
  });
});
