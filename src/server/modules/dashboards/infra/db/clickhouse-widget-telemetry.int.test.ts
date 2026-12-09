import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../../../../kernel/infra/db/client.js';
import {
  logRow,
  metricRow,
  openTestTelemetryDatabase,
  spanRow,
  type TestTelemetryDatabase,
} from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseWidgetTelemetry } from './clickhouse-widget-telemetry.js';

const PROJECT = '8b3f4d5e-0000-4000-8000-000000000001';
const OTHER_PROJECT = '8b3f4d5e-0000-4000-8000-000000000002';
const PERIOD = { from: new Date('2026-12-08T10:00:00Z'), to: new Date('2026-12-08T11:00:00Z') };
const at = (minutes: number) => new Date(PERIOD.from.getTime() + minutes * 60_000);

let database: TestTelemetryDatabase;
let widgets: ClickHouseWidgetTelemetry;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('dashboards');
  widgets = new ClickHouseWidgetTelemetry(database.telemetry, {} as Database);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
});

describe('ClickHouseWidgetTelemetry', () => {
  it('reads the points of a metric inside the period, oldest first', async () => {
    await database.telemetry.insert('metrics', [
      metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(20), value: 0.5 }),
      metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(10), value: null }),
      metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(-10), value: 0.9 }),
      metricRow({ projectId: PROJECT, metricName: 'memory', timestamp: at(10), value: 1 }),
      metricRow({ projectId: OTHER_PROJECT, metricName: 'cpu', timestamp: at(10), value: 1 }),
    ]);

    expect(await widgets.metricPoints(PROJECT, 'cpu', PERIOD)).toEqual([
      { timestamp: at(10), value: null },
      { timestamp: at(20), value: 0.5 },
    ]);
  });

  it('reads the latest root spans of the period, of a service when one is given', async () => {
    await database.telemetry.insert('spans', [
      spanRow({ projectId: PROJECT, traceId: 'a'.repeat(32), spanId: '1'.repeat(16), name: 'GET /old', startTime: at(5), durationMs: 12 }),
      spanRow({ projectId: PROJECT, traceId: 'b'.repeat(32), spanId: '2'.repeat(16), name: 'GET /new', startTime: at(30), statusCode: 'ERROR' }),
      spanRow({ projectId: PROJECT, traceId: 'b'.repeat(32), spanId: '3'.repeat(16), parentSpanId: '2'.repeat(16), startTime: at(31) }),
      spanRow({ projectId: PROJECT, traceId: 'c'.repeat(32), spanId: '4'.repeat(16), serviceName: 'billing', startTime: at(40) }),
      spanRow({ projectId: PROJECT, traceId: 'd'.repeat(32), spanId: '5'.repeat(16), startTime: at(70) }),
    ]);

    const traces = await widgets.recentTraces(PROJECT, { serviceName: 'shop', limit: 10 }, PERIOD);
    expect(traces.map(({ id, ...trace }) => trace)).toEqual([
      { traceId: 'b'.repeat(32), serviceName: 'shop', name: 'GET /new', statusCode: 'ERROR', startTime: at(30), durationMs: 100 },
      { traceId: 'a'.repeat(32), serviceName: 'shop', name: 'GET /old', statusCode: 'OK', startTime: at(5), durationMs: 12 },
    ]);
    expect(traces[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await widgets.recentTraces(PROJECT, { serviceName: null, limit: 1 }, PERIOD)).toMatchObject([{ serviceName: 'billing' }]);
  });

  it('reads the latest logs of the period, of a service when one is given', async () => {
    await database.telemetry.insert('logs', [
      logRow({ projectId: PROJECT, body: 'first', timestamp: at(5), severityNumber: 17, severityText: 'ERROR' }),
      logRow({ projectId: PROJECT, body: 'second', timestamp: at(15), severityText: '' }),
      logRow({ projectId: PROJECT, body: 'billing', timestamp: at(20), serviceName: 'billing' }),
      logRow({ projectId: PROJECT, body: 'later', timestamp: at(90) }),
    ]);

    const logs = await widgets.recentLogs(PROJECT, { serviceName: 'shop', limit: 10 }, PERIOD);
    expect(logs.map(({ id, ...log }) => log)).toEqual([
      { timestamp: at(15), severityNumber: '9', severityText: null, body: 'second', serviceName: 'shop' },
      { timestamp: at(5), severityNumber: '17', severityText: 'ERROR', body: 'first', serviceName: 'shop' },
    ]);
    expect(await widgets.recentLogs(PROJECT, { serviceName: null, limit: 1 }, PERIOD)).toMatchObject([{ body: 'billing' }]);
  });
});
