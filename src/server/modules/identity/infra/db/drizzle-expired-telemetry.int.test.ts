import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DrizzleExpiredTelemetry } from './drizzle-expired-telemetry.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_retention';
const PROJECT = '8b2e3d4c-0000-4000-8000-000000000001';
const OTHER_PROJECT = '8b2e3d4c-0000-4000-8000-000000000002';
const ORGANIZATION = '8b2e3d4c-0000-4000-8000-0000000000aa';
const BEFORE = new Date('2026-12-01T00:00:00Z');

let sql: postgres.Sql;
let telemetry: DrizzleExpiredTelemetry;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['projects', 'logs', 'spans', 'metrics']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  telemetry = new DrizzleExpiredTelemetry(drizzle(sql));
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.logs, ${TEST_SCHEMA}.spans, ${TEST_SCHEMA}.metrics, ${TEST_SCHEMA}.projects`);
  for (const [id, retentionDays] of [[PROJECT, '7'], [OTHER_PROJECT, '30']]) {
    await sql`INSERT INTO projects (id, organization_id, name, slug, retention_days) VALUES (${id}, ${ORGANIZATION}, ${id}, ${id}, ${retentionDays})`;
  }
});

const span = (projectId: string, at: string, spanId: string) =>
  sql`INSERT INTO spans (trace_id, span_id, project_id, service_name, name, kind, status_code, start_time, end_time)
    VALUES ('t', ${spanId}, ${projectId}, 'checkout', 'POST /orders', 'SERVER', 'OK', ${at}, ${at})`;
const log = (projectId: string, at: string) =>
  sql`INSERT INTO logs (project_id, service_name, timestamp, severity_number, body) VALUES (${projectId}, 'checkout', ${at}, '9', 'x')`;
const metric = (projectId: string, at: string) =>
  sql`INSERT INTO metrics (project_id, service_name, metric_name, metric_type, timestamp, value_double) VALUES (${projectId}, 'checkout', 'm', 'gauge', ${at}, 1)`;

describe('DrizzleExpiredTelemetry', () => {
  it('reads the retention days of every project', async () => {
    expect(await telemetry.retentions()).toEqual(
      expect.arrayContaining([
        { projectId: PROJECT, retentionDays: 7 },
        { projectId: OTHER_PROJECT, retentionDays: 30 },
      ]),
    );
  });

  it('deletes a batch of the telemetry of one kind the project recorded before the moment, and nothing else', async () => {
    await span(PROJECT, '2026-11-20T00:00:00Z', 's1');
    await span(PROJECT, '2026-11-21T00:00:00Z', 's2');
    await span(PROJECT, '2026-11-22T00:00:00Z', 's3');
    await span(PROJECT, '2026-12-02T00:00:00Z', 'kept');
    await span(OTHER_PROJECT, '2026-11-20T00:00:00Z', 'other');
    await log(PROJECT, '2026-11-20T00:00:00Z');
    await log(PROJECT, '2026-12-02T00:00:00Z');
    await metric(PROJECT, '2026-11-20T00:00:00Z');

    expect(await telemetry.deleteExpired('spans', PROJECT, BEFORE, 2)).toBe(2);
    expect(await telemetry.deleteExpired('spans', PROJECT, BEFORE, 2)).toBe(1);
    expect(await telemetry.deleteExpired('spans', PROJECT, BEFORE, 2)).toBe(0);
    expect(await telemetry.deleteExpired('logs', PROJECT, BEFORE, 10)).toBe(1);
    expect(await telemetry.deleteExpired('metrics', PROJECT, BEFORE, 10)).toBe(1);

    const spansLeft = await sql<{ span_id: string }[]>`SELECT span_id FROM spans ORDER BY span_id`;
    expect(spansLeft.map((row) => row.span_id)).toEqual(['kept', 'other']);
    expect((await sql`SELECT count(*)::int AS n FROM logs`)[0]?.n).toBe(1);
    expect((await sql`SELECT count(*)::int AS n FROM metrics`)[0]?.n).toBe(0);
  });
});
