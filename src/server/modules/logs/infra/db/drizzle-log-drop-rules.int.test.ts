import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LogDropRule } from '../../domain/log-drop-rule.js';
import { DrizzleLogDropRuleRepository } from './drizzle-log-drop-rule-repository.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_logs';
const PROJECT = '7a1d2c3b-0000-4000-8000-000000000001';
const OTHER_PROJECT = '7a1d2c3b-0000-4000-8000-000000000002';
const ORGANIZATION = '7a1d2c3b-0000-4000-8000-0000000000aa';
const NOW = new Date('2026-12-08T12:00:00Z');

let sql: postgres.Sql;
let rules: DrizzleLogDropRuleRepository;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['projects', 'log_drop_rules']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  rules = new DrizzleLogDropRuleRepository(drizzle(sql));
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.log_drop_rules, ${TEST_SCHEMA}.projects`);
  for (const [id, retentionDays] of [[PROJECT, '7'], [OTHER_PROJECT, '30']]) {
    await sql`INSERT INTO projects (id, organization_id, name, slug, retention_days) VALUES (${id}, ${ORGANIZATION}, ${id}, ${id}, ${retentionDays})`;
  }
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
