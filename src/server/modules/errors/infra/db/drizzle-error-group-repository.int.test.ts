import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ErrorGroup } from '../../domain/error-group.js';
import { tallyOf } from '../../domain/error-tally.js';
import { DrizzleErrorGroupRepository } from './drizzle-error-group-repository.js';

/** The tests never write to `public`: they copy the table structure to this schema and drop it at the end. */
const TEST_SCHEMA = 'tracklime_test';
const PROJECT = '6a1f0c3e-2b4d-4e5f-8a9b-0c1d2e3f4a5b';
const OTHER_PROJECT = '7b2a1d4f-3c5e-4f6a-9b0c-1d2e3f4a5b6c';
const ids = {
  timeout: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a01',
  refused: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a02',
  declined: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a03',
  elsewhere: '0b0f6a52-3c0e-4a52-9d55-0f3a1f1f7a04',
};

let sql: postgres.Sql;
let repository: DrizzleErrorGroupRepository;

const group = (id: string, projectId: string, message: string, serviceName: string, times: string[]) =>
  ErrorGroup.open(id, projectId, `fp-${id}`, tallyOf(times.map((iso) => ({ serviceName, type: 'Error', message, occurredAt: new Date(iso) }))));

beforeAll(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  expect(databaseUrl, 'DATABASE_URL must be set to run the integration tests (see .env.example)').toBeTruthy();

  sql = postgres(databaseUrl as string, { max: 1, connection: { search_path: TEST_SCHEMA }, onnotice: () => {} });
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.unsafe(`CREATE SCHEMA ${TEST_SCHEMA}`);
  await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.error_groups (LIKE public.error_groups INCLUDING ALL)`);
  repository = new DrizzleErrorGroupRepository(drizzle(sql));
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.error_groups`);
  await repository.add([
    group(ids.timeout, PROJECT, 'Gateway timeout', 'checkout', ['2026-12-08T10:00:00Z', '2026-12-08T11:00:00Z']),
    group(ids.refused, PROJECT, 'Connection refused (50%_off)', 'billing', ['2026-12-01T10:00:00Z']),
    group(ids.declined, PROJECT, 'Payment declined', 'billing', ['2026-12-05T10:00:00Z', '2026-12-05T11:00:00Z', '2026-12-05T12:00:00Z']),
    group(ids.elsewhere, OTHER_PROJECT, 'Gateway timeout', 'checkout', ['2026-12-08T10:00:00Z']),
  ]);
});

const criteria = { status: 'active' as const, service: null, search: '', sort: 'last-seen' as const, offset: 0, limit: 20 };
const titlesOf = (groups: ErrorGroup[]) => groups.map((one) => one.title);

describe('DrizzleErrorGroupRepository', () => {
  it('reads back what it stored, project by project', async () => {
    const [found] = await repository.findByIds(PROJECT, [ids.timeout, ids.elsewhere]);

    expect(found?.title).toBe('Gateway timeout');
    expect(found?.eventCount).toBe(2);
    expect(found?.lastSeenAt).toEqual(new Date('2026-12-08T11:00:00Z'));
    expect(found?.services).toEqual(['checkout']);
    expect(found?.fingerprints).toEqual([`fp-${ids.timeout}`]);
    expect(await repository.allOf(OTHER_PROJECT)).toHaveLength(1);
  });

  it('lists by status, service and literal search, sorted and paged, with the total', async () => {
    expect(titlesOf((await repository.list(PROJECT, criteria)).groups)).toEqual(['Gateway timeout', 'Payment declined', 'Connection refused (50%_off)']);
    expect(titlesOf((await repository.list(PROJECT, { ...criteria, sort: 'events' })).groups)[0]).toBe('Payment declined');
    expect(titlesOf((await repository.list(PROJECT, { ...criteria, sort: 'first-seen' })).groups)[2]).toBe('Connection refused (50%_off)');
    expect(titlesOf((await repository.list(PROJECT, { ...criteria, service: 'billing' })).groups)).toEqual(['Payment declined', 'Connection refused (50%_off)']);
    expect(titlesOf((await repository.list(PROJECT, { ...criteria, search: '%_' })).groups)).toEqual(['Connection refused (50%_off)']);
    expect(titlesOf((await repository.list(PROJECT, { ...criteria, search: 'GATEWAY' })).groups)).toEqual(['Gateway timeout']);

    const paged = await repository.list(PROJECT, { ...criteria, offset: 1, limit: 1 });
    expect(titlesOf(paged.groups)).toEqual(['Payment declined']);
    expect(paged.total).toBe(3);
  });

  it('counts the groups per status and lists the services', async () => {
    const [declined] = await repository.findByIds(PROJECT, [ids.declined]);
    declined?.changeStatus('resolved');
    if (declined) await repository.save([declined]);

    expect(await repository.countByStatus(PROJECT)).toEqual({ active: 2, ignored: 0, resolved: 1 });
    expect(await repository.servicesOf(PROJECT)).toEqual(['billing', 'checkout']);
  });

  it('records events without touching the status or assignee changed meanwhile, nor bringing back a removed group', async () => {
    const [timeout, refused] = await repository.findByIds(PROJECT, [ids.timeout, ids.refused]);
    await sql.unsafe(`UPDATE ${TEST_SCHEMA}.error_groups SET status = 'ignored' WHERE id = '${ids.timeout}'`);
    await repository.remove(PROJECT, [ids.refused]);

    timeout?.record(tallyOf([{ serviceName: 'search', type: 'Error', message: 'x', occurredAt: new Date('2026-12-08T12:00:00Z') }]));
    await repository.recordEvents([timeout, refused].filter((one): one is ErrorGroup => one !== undefined));

    const [recorded] = await repository.findByIds(PROJECT, [ids.timeout]);
    expect(recorded?.status).toBe('ignored');
    expect(recorded?.eventCount).toBe(1);
    expect(recorded?.services).toEqual(['checkout', 'search']);
    expect(await repository.findByIds(PROJECT, [ids.refused])).toEqual([]);
  });

  it('saves a merge: merged fingerprints, assignee, and the absorbed group removed', async () => {
    const [timeout, declined] = await repository.findByIds(PROJECT, [ids.timeout, ids.declined]);
    if (!timeout || !declined) return expect.fail('both groups were stored');
    timeout.absorb([declined]);
    timeout.assignTo(null);

    await repository.remove(PROJECT, [ids.declined]);
    await repository.save([timeout]);

    const [merged] = await repository.findByIds(PROJECT, [ids.timeout]);
    expect(merged?.fingerprints).toEqual([`fp-${ids.timeout}`, `fp-${ids.declined}`]);
    expect(merged?.eventCount).toBe(5);
    expect(await repository.allOf(PROJECT)).toHaveLength(2);
  });
});
