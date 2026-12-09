import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql as clickHouseSql, raw } from '../../../../kernel/infra/db/clickhouse-sql.js';
import { logRow, metricRow, openTestTelemetryDatabase, spanRow, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseExpiredTelemetry } from './clickhouse-expired-telemetry.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_retention';
const PROJECT = '8b2e3d4c-0000-4000-8000-000000000001';
const OTHER_PROJECT = '8b2e3d4c-0000-4000-8000-000000000002';
const ORGANIZATION = '8b2e3d4c-0000-4000-8000-0000000000aa';
const BEFORE = new Date('2026-12-01T00:00:00Z');

let sql: postgres.Sql;
let database: TestTelemetryDatabase;
let telemetry: ClickHouseExpiredTelemetry;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.projects (LIKE public.projects INCLUDING ALL)`);
  database = await openTestTelemetryDatabase('retention');
  telemetry = new ClickHouseExpiredTelemetry(database.telemetry, drizzle(sql));
});

afterAll(async () => {
  await database.drop();
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.projects`);
  await database.truncate();
  for (const [id, retentionDays] of [[PROJECT, '7'], [OTHER_PROJECT, '30']]) {
    await sql`INSERT INTO projects (id, organization_id, name, slug, retention_days) VALUES (${id}, ${ORGANIZATION}, ${id}, ${id}, ${retentionDays})`;
  }
});

const span = (projectId: string, at: string, spanId: string) =>
  database.telemetry.insert('spans', [spanRow({ projectId, traceId: 't'.repeat(32), spanId, startTime: new Date(at) })]);
const log = (projectId: string, at: string) => database.telemetry.insert('logs', [logRow({ projectId, body: 'x', timestamp: new Date(at) })]);
const metric = (projectId: string, at: string) =>
  database.telemetry.insert('metrics', [metricRow({ projectId, metricName: 'm', timestamp: new Date(at), value: 1 })]);
const countOf = async (table: string) =>
  Number((await database.telemetry.rows<{ n: number }>(clickHouseSql`SELECT count() AS n FROM ${raw(table)}`))[0]?.n);

describe('ClickHouseExpiredTelemetry', () => {
  it('reads the retention days of every project', async () => {
    expect(await telemetry.retentions()).toEqual(
      expect.arrayContaining([
        { projectId: PROJECT, retentionDays: 7 },
        { projectId: OTHER_PROJECT, retentionDays: 30 },
      ]),
    );
  });

  it('deletes the telemetry of one kind the project recorded before the moment, and nothing else', async () => {
    await span(PROJECT, '2026-11-20T00:00:00Z', 's1');
    await span(PROJECT, '2026-11-21T00:00:00Z', 's2');
    await span(PROJECT, '2026-11-22T00:00:00Z', 's3');
    await span(PROJECT, '2026-12-02T00:00:00Z', 'kept');
    await span(OTHER_PROJECT, '2026-11-20T00:00:00Z', 'other');
    await log(PROJECT, '2026-11-20T00:00:00Z');
    await log(PROJECT, '2026-12-02T00:00:00Z');
    await metric(PROJECT, '2026-11-20T00:00:00Z');

    expect(await telemetry.deleteExpired('spans', PROJECT, BEFORE)).toBe(3);
    expect(await telemetry.deleteExpired('spans', PROJECT, BEFORE)).toBe(0);
    expect(await telemetry.deleteExpired('logs', PROJECT, BEFORE)).toBe(1);
    expect(await telemetry.deleteExpired('metrics', PROJECT, BEFORE)).toBe(1);

    const spansLeft = await database.telemetry.rows<{ span_id: string }>(clickHouseSql`SELECT span_id FROM spans ORDER BY span_id`);
    expect(spansLeft.map((row) => row.span_id)).toEqual(['kept', 'other']);
    expect(await countOf('logs')).toBe(1);
    expect(await countOf('metrics')).toBe(0);
  });
});
