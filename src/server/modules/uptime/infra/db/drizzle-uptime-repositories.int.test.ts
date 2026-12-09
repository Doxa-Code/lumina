import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { UptimeMonitor } from '../../domain/uptime-monitor.js';
import { DrizzleUptimeCheckLog, DrizzleUptimeMonitorRepository } from './drizzle-uptime-repositories.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_uptime';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-08T12:00:00Z');
const id = (n: number) => `6f1d2c3b-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const SETTINGS = {
  name: 'API',
  url: 'https://api.shop.com',
  expectedStatusMin: 200,
  expectedStatusMax: 299,
  intervalSeconds: 60,
  timeoutMs: 5000,
  shownOnStatusPage: true,
  notificationChannelIds: [id(9)],
};

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['uptime_monitors', 'uptime_checks']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.uptime_monitors, ${TEST_SCHEMA}.uptime_checks`);
});

const monitor = (n: number) => {
  const created = UptimeMonitor.create(id(n), PROJECT, SETTINGS, NOW);
  return created.ok ? created.value : expect.fail('invalid monitor');
};

describe('DrizzleUptimeMonitorRepository', () => {
  it('saves a monitor with its channels, lists the due ones and deletes it', async () => {
    const repository = new DrizzleUptimeMonitorRepository(drizzle(sql));
    const due = monitor(1);
    const later = monitor(2);
    later.recordCheck({ up: true, statusCode: 200, responseMs: 5, failureReason: null }, NOW);
    await repository.save(due);
    await repository.save(later);

    expect((await repository.listDue(NOW, 10)).map((found) => found.id)).toEqual([id(1)]);
    expect((await repository.findById(PROJECT, id(2)))?.snapshot()).toMatchObject({ state: 'up', notificationChannelIds: [id(9)] });
    expect(await repository.delete(PROJECT, id(1))).toBe(true);
    expect(await repository.delete(PROJECT, id(1))).toBe(false);
  });
});

describe('DrizzleUptimeCheckLog', () => {
  it('counts checks and failures per monitor and UTC day, and lists the latest first', async () => {
    const log = new DrizzleUptimeCheckLog(drizzle(sql));
    const up = { up: true, statusCode: 200, responseMs: 5, failureReason: null };
    const down = { up: false, statusCode: 500, responseMs: 5, failureReason: 'Unexpected status 500' };
    await log.record(id(11), id(1), up, new Date('2026-12-07T23:59:00Z'));
    await log.record(id(12), id(1), down, new Date('2026-12-08T00:01:00Z'));
    await log.record(id(13), id(1), up, NOW);

    const counts = await log.dailyCounts([id(1)], new Date('2026-12-07T00:00:00Z'));
    expect(counts.sort((a, b) => a.day.localeCompare(b.day))).toEqual([
      { monitorId: id(1), day: '2026-12-07', checks: 1, failures: 0 },
      { monitorId: id(1), day: '2026-12-08', checks: 2, failures: 1 },
    ]);
    expect((await log.recent(id(1), 2)).map((check) => check.up)).toEqual([true, false]);
  });
});
