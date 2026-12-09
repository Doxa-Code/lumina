import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Runbook } from '../../domain/runbook.js';
import { DrizzleRunbookErrorGroups, DrizzleRunbookRepository } from './drizzle-runbook-repositories.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_runbooks';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const GROUP = '6f1d2c3b-0000-4000-8000-0000000000e1';
const id = (n: number) => `6f1d2c3b-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const AT = new Date('2026-12-08T12:00:00Z');

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['runbooks', 'runbook_error_groups', 'error_groups']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.runbooks, ${TEST_SCHEMA}.runbook_error_groups, ${TEST_SCHEMA}.error_groups`);
});

describe('DrizzleRunbookRepository', () => {
  it('saves, pins to an error group, unpins and deletes', async () => {
    const repository = new DrizzleRunbookRepository(drizzle(sql));
    const created = Runbook.create(id(1), PROJECT, { title: 'Payments', body: 'Call the PSP', errorTextPattern: 'declined', serviceName: null }, AT);
    await repository.save(created.ok ? created.value : expect.fail('invalid runbook'));
    await repository.pin(id(1), GROUP);
    await repository.pin(id(1), GROUP);

    expect(await repository.pinnedTo(GROUP)).toEqual([id(1)]);
    await repository.unpin(id(1), GROUP);
    expect(await repository.pinnedTo(GROUP)).toEqual([]);
    expect((await repository.listByProject(PROJECT)).map((runbook) => runbook.snapshot().errorTextPattern)).toEqual(['declined']);
    expect(await repository.delete(PROJECT, id(1))).toBe(true);
  });
});

describe('DrizzleRunbookErrorGroups', () => {
  it('reads the title, type and services of an error group of the project only', async () => {
    await sql`INSERT INTO error_groups (id, project_id, fingerprint, title, type, first_seen_at, last_seen_at, services)
      VALUES (${GROUP}, ${PROJECT}, 'f1', 'Card declined', 'PaymentError', ${AT.toISOString()}, ${AT.toISOString()}, '["checkout"]'::jsonb)`;
    const errorGroups = new DrizzleRunbookErrorGroups(drizzle(sql));

    expect(await errorGroups.find(PROJECT, GROUP)).toEqual({ id: GROUP, title: 'Card declined', type: 'PaymentError', services: ['checkout'] });
    expect(await errorGroups.find(id(2), GROUP)).toBeNull();
  });
});
