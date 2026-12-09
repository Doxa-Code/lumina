import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StatusIncident } from '../../domain/status-incident.js';
import { StatusPage } from '../../domain/status-page.js';
import { DrizzleStatusIncidentRepository, DrizzleStatusPageRepository } from './drizzle-status-page-repositories.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_status_pages';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const id = (n: number) => `6f1d2c3b-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const AT = new Date('2026-12-08T12:00:00Z');

let sql: postgres.Sql;

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();
  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  for (const table of ['status_pages', 'status_incidents', 'status_incident_updates']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.status_pages, ${TEST_SCHEMA}.status_incidents, ${TEST_SCHEMA}.status_incident_updates`);
});

describe('DrizzleStatusPageRepository', () => {
  it('finds the page by project and by slug after a change', async () => {
    const repository = new DrizzleStatusPageRepository(drizzle(sql));
    const created = StatusPage.create(id(1), PROJECT, { slug: 'shop', title: 'Shop', description: null, published: false }, AT);
    const page = created.ok ? created.value : expect.fail('invalid page');
    await repository.save(page);
    page.change({ slug: 'shop-status', title: 'Shop', description: 'All systems', published: true }, AT);
    await repository.save(page);

    expect((await repository.findBySlug('shop-status'))?.snapshot()).toMatchObject({ projectId: PROJECT, published: true, description: 'All systems' });
    expect(await repository.findBySlug('shop')).toBeNull();
    expect((await repository.findByProject(PROJECT))?.snapshot().id).toBe(id(1));
  });
});

describe('DrizzleStatusIncidentRepository', () => {
  it('keeps the updates of an incident in order and lists open ones even when old', async () => {
    const repository = new DrizzleStatusIncidentRepository(drizzle(sql));
    const opened = StatusIncident.open({ incident: id(1), update: id(2) }, PROJECT, { title: 'Slow', impact: 'degraded', message: 'Looking' }, new Date('2026-10-01T00:00:00Z'));
    const incident = opened.ok ? opened.value : expect.fail('invalid incident');
    await repository.save(incident);
    incident.postUpdate(id(3), 'identified', 'Found it', new Date('2026-10-01T01:00:00Z'));
    await repository.save(incident);

    const [listed] = await repository.listRecent(PROJECT, AT, 10);
    expect(listed?.snapshot()).toMatchObject({ status: 'identified', updates: [{ message: 'Looking' }, { message: 'Found it' }] });
    incident.postUpdate(id(4), 'resolved', 'Fixed', new Date('2026-10-01T02:00:00Z'));
    await repository.save(incident);
    expect(await repository.listRecent(PROJECT, AT, 10)).toEqual([]);
    expect((await repository.findById(PROJECT, id(1)))?.snapshot().updates).toHaveLength(3);
  });
});
