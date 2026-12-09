import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { HelpdeskIntegration } from '../../domain/helpdesk-integration.js';
import { HelpdeskTicket } from '../../domain/helpdesk-ticket.js';
import { DrizzleHelpdeskIntegrationRepository, DrizzleHelpdeskTicketRepository } from './drizzle-helpdesk-repositories.js';

/** Its own schema, copied from `public`, so it never writes there nor races other integration test files. */
const TEST_SCHEMA = 'tracklime_test_helpdesk';
const PROJECT = '6f1d2c3b-0000-4000-8000-000000000001';
const OTHER_PROJECT = '6f1d2c3b-0000-4000-8000-000000000002';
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
  for (const table of ['helpdesk_integrations', 'helpdesk_tickets']) {
    await sql.unsafe(`CREATE TABLE ${TEST_SCHEMA}.${table} (LIKE public.${table} INCLUDING ALL)`);
  }
});

afterAll(async () => {
  await sql.unsafe(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await sql.end();
});

beforeEach(async () => {
  await sql.unsafe(`TRUNCATE TABLE ${TEST_SCHEMA}.helpdesk_integrations, ${TEST_SCHEMA}.helpdesk_tickets`);
});

describe('DrizzleHelpdeskIntegrationRepository', () => {
  it('keeps one integration per project and updates it', async () => {
    const repository = new DrizzleHelpdeskIntegrationRepository(drizzle(sql));
    const created = HelpdeskIntegration.create(PROJECT, 'https://desk.example.com/hook', 'whsec_1', true, AT);
    const integration = created.ok ? created.value : expect.fail('invalid integration');
    await repository.save(integration);
    integration.change('https://desk.example.com/hook2', false, AT);
    integration.rotateSecret('whsec_2', AT);
    await repository.save(integration);

    expect((await repository.find(PROJECT))?.snapshot()).toEqual({ projectId: PROJECT, webhookUrl: 'https://desk.example.com/hook2', signingSecret: 'whsec_2', enabled: false, updatedAt: AT });
    expect(await repository.find(OTHER_PROJECT)).toBeNull();
  });
});

describe('DrizzleHelpdeskTicketRepository', () => {
  it('lists the tickets of an error group, the newest first, only in its project', async () => {
    const repository = new DrizzleHelpdeskTicketRepository(drizzle(sql));
    await repository.save(HelpdeskTicket.opened(id(1), PROJECT, GROUP, null, AT));
    const linked = HelpdeskTicket.linked(id(2), PROJECT, GROUP, 'https://desk.example.com/tickets/7', new Date(AT.getTime() + 1000));
    await repository.save(linked.ok ? linked.value : expect.fail('invalid ticket'));

    const tickets = await repository.listByErrorGroup(PROJECT, GROUP);

    expect(tickets.map((ticket) => ticket.snapshot())).toEqual([
      { id: id(2), projectId: PROJECT, errorGroupId: GROUP, ticketUrl: 'https://desk.example.com/tickets/7', origin: 'linked', createdAt: new Date(AT.getTime() + 1000) },
      { id: id(1), projectId: PROJECT, errorGroupId: GROUP, ticketUrl: null, origin: 'opened', createdAt: AT },
    ]);
    expect(await repository.listByErrorGroup(OTHER_PROJECT, GROUP)).toEqual([]);
  });
});
