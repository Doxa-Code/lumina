import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, expect } from 'vitest';
import { DrizzleUserRepository } from './drizzle-user-repository.js';
import { describeUserRepositoryContract } from './user-repository.contract.js';

/** The tests never write to `public`: they copy the table structure to this schema and drop it at the end. */
const TEST_SCHEMA = 'lumina_test';

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();

  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.users (LIKE public.users INCLUDING ALL)`);
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

describeUserRepositoryContract('DrizzleUserRepository', async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.users`);
  return new DrizzleUserRepository(drizzle(sql));
});
