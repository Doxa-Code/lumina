import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { logRow, openTestTelemetryDatabase, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseLogList } from './clickhouse-log-list.js';

const PROJECT = '4c5d6e7f-0000-4000-8000-000000000001';
const OTHER_PROJECT = '4c5d6e7f-0000-4000-8000-000000000002';
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 8, 10, minutes));

let database: TestTelemetryDatabase;
let logList: ClickHouseLogList;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('log_list');
  logList = new ClickHouseLogList(database.telemetry);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
  await database.telemetry.insert('logs', [
    logRow({ projectId: PROJECT, body: 'paid 100% of the order', timestamp: at(1), serviceName: 'checkout-api', attributes: { 'order.id': 7 } }),
    logRow({ projectId: PROJECT, body: 'card declined', timestamp: at(2), severityNumber: 17, severityText: 'ERROR', traceId: 'a'.repeat(32) }),
    logRow({ projectId: PROJECT, body: 'paid 1000 orders', timestamp: at(3) }),
    logRow({ projectId: OTHER_PROJECT, body: 'card declined', timestamp: at(2) }),
  ]);
});

describe('ClickHouseLogList', () => {
  const all = { attributes: [], limit: 50, offset: 0 };

  it('lists the logs of the project newest first, a page at a time', async () => {
    expect((await logList.list(PROJECT, all)).map((log) => log.body)).toEqual(['paid 1000 orders', 'card declined', 'paid 100% of the order']);
    expect((await logList.list(PROJECT, { ...all, limit: 1, offset: 1 })).map((log) => log.body)).toEqual(['card declined']);
  });

  it('filters by service, severity, trace, text and attributes', async () => {
    const bodies = async (criteria: Partial<Parameters<ClickHouseLogList['list']>[1]>) =>
      (await logList.list(PROJECT, { ...all, ...criteria })).map((log) => log.body);

    expect(await bodies({ serviceName: 'checkout' })).toEqual(['paid 100% of the order']);
    expect(await bodies({ severityNumber: 13 })).toEqual(['card declined']);
    expect(await bodies({ traceId: 'a'.repeat(32) })).toEqual(['card declined']);
    expect(await bodies({ search: '100%' })).toEqual(['paid 100% of the order']);
    expect(await bodies({ attributes: [{ key: 'order.id', value: '7' }] })).toEqual(['paid 100% of the order']);
    expect(await bodies({ from: at(2), to: at(2) })).toEqual(['card declined']);
  });

  it('opens a log of the project by its id', async () => {
    const [declined] = await logList.list(PROJECT, { ...all, severityNumber: 17 });

    expect(await logList.get(PROJECT, declined?.id ?? '')).toMatchObject({
      body: 'card declined',
      severityNumber: 17,
      severityText: 'ERROR',
      traceId: 'a'.repeat(32),
      spanId: null,
      timestamp: at(2).toISOString(),
    });
    expect(await logList.get(OTHER_PROJECT, declined?.id ?? '')).toBeNull();
  });
});
