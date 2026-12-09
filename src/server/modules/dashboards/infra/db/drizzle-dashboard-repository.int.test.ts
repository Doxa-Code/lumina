import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, expect } from 'vitest';
import { describeDashboardRepositoryContract } from './dashboard-repository.contract.js';
import { DrizzleDashboardRepository } from './drizzle-dashboard-repository.js';

/** The tests never write to `public`: they copy the table structure to this schema and drop it at the end. */
const TEST_SCHEMA = 'tracklime_test';

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();

  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.dashboards_extended (LIKE public.dashboards_extended INCLUDING ALL)`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.dashboard_widgets_extended (LIKE public.dashboard_widgets_extended INCLUDING ALL)`);
  // LIKE copies no foreign key: the cascade from a dashboard to its widgets is the one the repository relies on.
  await sql.unsafe(
    `ALTER TABLE ${TEST_SCHEMA}.dashboard_widgets_extended ADD FOREIGN KEY (dashboard_id) REFERENCES ${TEST_SCHEMA}.dashboards_extended (id) ON DELETE CASCADE`,
  );
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

describeDashboardRepositoryContract('DrizzleDashboardRepository', async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.dashboard_widgets_extended, ${TEST_SCHEMA}.dashboards_extended`);
  return new DrizzleDashboardRepository(drizzle(sql));
});
