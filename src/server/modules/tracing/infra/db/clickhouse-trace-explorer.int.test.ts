import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openTestTelemetryDatabase, spanRow, type TestSpan, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseTraceExplorer } from './clickhouse-trace-explorer.js';

const PROJECT = '5d6e7f80-0000-4000-8000-000000000001';
const OTHER_PROJECT = '5d6e7f80-0000-4000-8000-000000000002';
const PERIOD = { from: new Date('2026-12-08T10:00:00Z'), to: new Date('2026-12-08T11:00:00Z') };
const at = (minutes: number) => new Date(PERIOD.from.getTime() + minutes * 60_000);
const trace = (digit: string) => digit.repeat(32);
const spanId = (digit: string) => digit.repeat(16);

let database: TestTelemetryDatabase;
let explorer: ClickHouseTraceExplorer;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('trace_explorer');
  explorer = new ClickHouseTraceExplorer(database.telemetry);
});

afterAll(async () => {
  await database.drop();
});

async function spans(...rows: Array<Omit<TestSpan, 'projectId'> & { projectId?: string }>) {
  await database.telemetry.insert('spans', rows.map((row) => spanRow({ ...row, projectId: row.projectId ?? PROJECT })));
}

beforeEach(async () => {
  await database.truncate();
  // Checkout: a root in shop calling payments, which fails; search: a lone root; one root of another project.
  await spans(
    { traceId: trace('1'), spanId: spanId('1'), name: 'POST /checkout', startTime: at(10), durationMs: 300, attributes: { 'http.route': '/checkout' } },
    { traceId: trace('1'), spanId: spanId('2'), parentSpanId: spanId('1'), serviceName: 'payments', name: 'charge', startTime: at(11), durationMs: 200, statusCode: 'ERROR', statusMessage: 'card declined', attributes: { 'card.brand': 'visa' } },
    { traceId: trace('2'), spanId: spanId('3'), name: 'GET /search', startTime: at(20), durationMs: 50 },
    { traceId: trace('3'), spanId: spanId('4'), name: 'GET /search', startTime: at(20), projectId: OTHER_PROJECT },
  );
});

describe('ClickHouseTraceExplorer', () => {
  const all = { attributes: [], limit: 50, offset: 0 };

  it('lists the root spans newest first, with how many spans and errors their trace has', async () => {
    const traces = await explorer.list(PROJECT, all);

    expect(traces.map((root) => [root.traceId, root.name, root.spanCount, root.errorCount])).toEqual([
      [trace('2'), 'GET /search', 1, 0],
      [trace('1'), 'POST /checkout', 2, 1],
    ]);
    expect(traces[1]).toMatchObject({ startTime: at(10).toISOString(), durationMs: 300, attributes: { 'http.route': '/checkout' } });
  });

  it('finds a trace by a service or an attribute of any of its spans, and by a part of its name', async () => {
    expect((await explorer.list(PROJECT, { ...all, serviceName: 'payments' })).map((root) => root.traceId)).toEqual([trace('1')]);
    expect((await explorer.list(PROJECT, { ...all, attributes: [{ key: 'card.brand', value: 'visa' }] })).map((root) => root.traceId)).toEqual([
      trace('1'),
    ]);
    expect((await explorer.list(PROJECT, { ...all, search: 'search' })).map((root) => root.traceId)).toEqual([trace('2')]);
    expect(await explorer.list(PROJECT, { ...all, from: at(30) })).toEqual([]);
  });

  it('opens a trace with all its spans, oldest first', async () => {
    const opened = await explorer.get(PROJECT, trace('1'));

    expect(opened).toMatchObject({
      traceId: trace('1'),
      startTime: at(10).toISOString(),
      durationMs: 60_200,
      spanCount: 2,
      errorCount: 1,
      services: ['shop', 'payments'],
    });
    expect(opened?.spans.map((span) => [span.spanId, span.parentSpanId, span.statusMessage])).toEqual([
      [spanId('1'), null, null],
      [spanId('2'), spanId('1'), 'card declined'],
    ]);
    expect(await explorer.get(OTHER_PROJECT, trace('1'))).toBeNull();
  });

  it('sums up the services and the endpoints of the period', async () => {
    const services = await explorer.services(PROJECT, PERIOD);
    expect(services.map((service) => [service.serviceName, service.spanCount, service.traceCount, service.errorCount])).toEqual([
      ['shop', 2, 2, 0],
      ['payments', 1, 1, 1],
    ]);

    const slowest = await explorer.slowestEndpoints(PROJECT, PERIOD, 10);
    expect(slowest.map((endpoint) => [endpoint.name, endpoint.avgDurationMs, endpoint.count])).toEqual([
      ['POST /checkout', 300, 1],
      ['GET /search', 50, 1],
    ]);
    expect(await explorer.errorEndpoints(PROJECT, PERIOD, 10)).toEqual([]);
  });

  it('gives the recent error spans and the spans per slice of time', async () => {
    expect((await explorer.recentErrors(PROJECT, 10)).map((error) => [error.name, error.statusMessage])).toEqual([['charge', 'card declined']]);

    expect(await explorer.stats(PROJECT, PERIOD, '15m')).toEqual([
      { timestamp: at(0).toISOString(), count: 2, errorCount: 1, avgDurationMs: 250 },
      { timestamp: at(15).toISOString(), count: 1, errorCount: 0, avgDurationMs: 50 },
    ]);
  });
});
