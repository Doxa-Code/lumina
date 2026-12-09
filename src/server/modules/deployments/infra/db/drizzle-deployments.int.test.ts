import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Deployment } from '../../domain/deployment.js';
import { DrizzleDeploymentRepository } from './drizzle-deployment-repository.js';
import { DrizzleDeploymentTelemetry } from './drizzle-deployment-telemetry.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_deployments';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const DEPLOYED_AT = new Date('2026-12-08T10:00:00Z');
const AFTER = new Date('2026-12-08T11:00:00Z');

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['deployments', 'spans', 'error_groups']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.deployments, ${TEST_SCHEMA}.spans, ${TEST_SCHEMA}.error_groups`);
});

let spanCount = 0;
async function rootSpan(serviceName: string, statusCode: string, start: Date, parentSpanId: string | null = null) {
  spanCount += 1;
  const id = spanCount.toString(16).padStart(16, '0');
  await sql`
    INSERT INTO spans (trace_id, span_id, parent_span_id, project_id, service_name, name, kind, status_code,
      start_time, end_time, duration_ms, attributes, resource_attributes)
    VALUES (${id.padStart(32, '0')}, ${id}, ${parentSpanId}, ${PROJECT}, ${serviceName}, 'GET /', 'SERVER', ${statusCode},
      ${start.toISOString()}, ${start.toISOString()}, 1, '{}'::jsonb, '{}'::jsonb)`;
}

describe('DrizzleDeploymentRepository', () => {
  it('saves, finds by version, completes and lists the most recent first', async () => {
    const repository = new DrizzleDeploymentRepository(drizzle(sql));
    const id = '6f1d2c3b-0000-4000-8000-0000000000d1';
    await repository.save(Deployment.detect(id, PROJECT, 'checkout', '2.0.0', DEPLOYED_AT));
    const found = await repository.findByVersion(PROJECT, 'checkout', '2.0.0');
    found?.confirm({ commitSha: 'abcdef1', description: null, environment: 'production', deployedAt: DEPLOYED_AT });
    await repository.save(found as Deployment);
    await repository.save(Deployment.detect('6f1d2c3b-0000-4000-8000-0000000000d2', PROJECT, 'checkout', '2.1.0', AFTER));

    const listed = (await repository.list(PROJECT, 10)).map((deployment) => deployment.snapshot());
    expect(listed.map((deployment) => deployment.version)).toEqual(['2.1.0', '2.0.0']);
    expect(listed[1]).toMatchObject({ id, source: 'reported', commitSha: 'abcdef1', environment: 'production' });
  });

  it('keeps the first of two deployments detected at once for the same version', async () => {
    const repository = new DrizzleDeploymentRepository(drizzle(sql));
    await repository.save(Deployment.detect('6f1d2c3b-0000-4000-8000-0000000000d1', PROJECT, 'checkout', '2.0.0', DEPLOYED_AT));
    await repository.save(Deployment.detect('6f1d2c3b-0000-4000-8000-0000000000d2', PROJECT, 'checkout', '2.0.0', AFTER));
    expect((await repository.list(PROJECT, 10)).map((deployment) => deployment.id)).toEqual(['6f1d2c3b-0000-4000-8000-0000000000d1']);
  });
});

describe('DrizzleDeploymentTelemetry', () => {
  it('counts the requests and failed requests of the service in the window, by their root spans', async () => {
    await rootSpan('checkout', 'OK', DEPLOYED_AT);
    await rootSpan('checkout', 'ERROR', new Date('2026-12-08T10:30:00Z'));
    await rootSpan('checkout', 'ERROR', new Date('2026-12-08T10:31:00Z'), 'aaaaaaaaaaaaaaaa');
    await rootSpan('checkout', 'OK', AFTER);
    await rootSpan('search', 'ERROR', DEPLOYED_AT);

    const counts = await new DrizzleDeploymentTelemetry(drizzle(sql)).requestCounts(PROJECT, 'checkout', DEPLOYED_AT, AFTER);
    expect(counts).toEqual({ requests: 2, failedRequests: 1 });
  });

  it('finds the error groups of the service first seen in the window', async () => {
    const group = async (title: string, services: string[], firstSeenAt: Date) =>
      sql`INSERT INTO error_groups (project_id, fingerprint, title, first_seen_at, last_seen_at, services)
        VALUES (${PROJECT}, ${title}, ${title}, ${firstSeenAt.toISOString()}, ${firstSeenAt.toISOString()}, ${JSON.stringify(services)}::text::jsonb)`;
    await group('Card declined', ['checkout'], new Date('2026-12-08T10:05:00Z'));
    await group('Older', ['checkout'], new Date('2026-12-08T09:00:00Z'));
    await group('Other service', ['search'], new Date('2026-12-08T10:05:00Z'));

    const found = await new DrizzleDeploymentTelemetry(drizzle(sql)).errorGroupsFirstSeen(PROJECT, 'checkout', DEPLOYED_AT, AFTER, 5);
    expect(found.map((errorGroup) => errorGroup.title)).toEqual(['Card declined']);
  });
});
