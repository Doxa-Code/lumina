import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { logRow, openTestTelemetryDatabase, spanRow, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseTracingTelemetry } from './clickhouse-tracing-telemetry.js';

const PROJECT = '7a2e3c4d-0000-4000-8000-000000000001';
const OTHER_PROJECT = '7a2e3c4d-0000-4000-8000-000000000002';
const PERIOD = { from: new Date('2026-12-08T00:00:00Z'), to: new Date('2026-12-08T12:00:00Z') };

let database: TestTelemetryDatabase;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('tracing');
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
});

interface SpanRow {
  traceId: string;
  spanId: string;
  parentSpanId?: string | null;
  serviceName: string;
  statusCode?: string;
  durationMs?: number;
  startTime?: Date;
  projectId?: string;
}

async function span(row: SpanRow) {
  await database.telemetry.insert('spans', [spanRow({ ...row, projectId: row.projectId ?? PROJECT })]);
}

interface LogRow {
  body: string;
  traceId: string | null;
  spanId: string | null;
  timestamp: Date;
  projectId?: string;
}

async function log(row: LogRow) {
  await database.telemetry.insert('logs', [
    logRow({ ...row, projectId: row.projectId ?? PROJECT, severityNumber: 13, severityText: 'WARN', attributes: { attempt: 2 } }),
  ]);
}

const trace = (digit: string) => digit.repeat(32);
const spanId = (digit: string) => digit.repeat(16);
const telemetry = () => new ClickHouseTracingTelemetry(database.telemetry);

describe('ClickHouseTracingTelemetry.tallies', () => {
  it('counts the calls from the service of each parent span to the service of its child', async () => {
    await span({ traceId: trace('1'), spanId: spanId('1'), serviceName: 'shop' });
    await span({ traceId: trace('1'), spanId: spanId('2'), parentSpanId: spanId('1'), serviceName: 'payments', durationMs: 40 });
    await span({ traceId: trace('1'), spanId: spanId('3'), parentSpanId: spanId('1'), serviceName: 'payments', durationMs: 60, statusCode: 'ERROR' });
    await span({ traceId: trace('1'), spanId: spanId('4'), parentSpanId: spanId('2'), serviceName: 'payments', durationMs: 5 });

    const tallies = await telemetry().tallies(PROJECT, PERIOD);

    expect(tallies).toEqual(
      expect.arrayContaining([
        { callerService: 'shop', calleeService: 'payments', callCount: 2, errorCount: 1, totalDurationMs: 100 },
        { callerService: 'payments', calleeService: 'payments', callCount: 1, errorCount: 0, totalDurationMs: 5 },
      ]),
    );
    expect(tallies).toHaveLength(2);
  });

  it('links a child only to the parent of its own trace and project', async () => {
    await span({ traceId: trace('2'), spanId: spanId('5'), serviceName: 'shop' });
    await span({ traceId: trace('3'), spanId: spanId('5'), serviceName: 'mail' });
    await span({ traceId: trace('3'), spanId: spanId('6'), parentSpanId: spanId('5'), serviceName: 'payments' });
    await span({ traceId: trace('3'), spanId: spanId('5'), serviceName: 'other', projectId: OTHER_PROJECT });

    const tallies = await telemetry().tallies(PROJECT, PERIOD);

    expect(tallies.map((tally) => [tally.callerService, tally.calleeService])).toEqual([['mail', 'payments']]);
  });

  it('counts only the calls that started in the period, leaving out root spans', async () => {
    await span({ traceId: trace('4'), spanId: spanId('7'), serviceName: 'shop', startTime: new Date('2026-12-07T10:00:00Z') });
    await span({ traceId: trace('4'), spanId: spanId('8'), parentSpanId: spanId('7'), serviceName: 'payments', startTime: new Date('2026-12-07T10:00:01Z') });
    await span({ traceId: trace('5'), spanId: spanId('9'), serviceName: 'shop' });

    expect(await telemetry().tallies(PROJECT, PERIOD)).toEqual([]);
  });
});

describe('ClickHouseTracingTelemetry.of', () => {
  it('answers the logs of the span, oldest first, at most the limit', async () => {
    await log({ body: 'second', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:02Z') });
    await log({ body: 'first', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:01Z') });
    await log({ body: 'third', traceId: trace('6'), spanId: spanId('a'), timestamp: new Date('2026-12-08T10:00:03Z') });

    const found = await telemetry().of(PROJECT, trace('6'), spanId('a'), 2);

    expect(found).toEqual([
      {
        id: expect.any(String),
        traceId: trace('6'),
        spanId: spanId('a'),
        serviceName: 'shop',
        timestamp: new Date('2026-12-08T10:00:01Z'),
        severityNumber: 13,
        severityText: 'WARN',
        body: 'first',
        attributes: { attempt: 2 },
      },
      expect.objectContaining({ body: 'second' }),
    ]);
  });

  it('leaves out logs of other spans, other traces, other projects and logs without a span', async () => {
    const at = new Date('2026-12-08T10:00:00Z');
    await log({ body: 'other span', traceId: trace('7'), spanId: spanId('c'), timestamp: at });
    await log({ body: 'other trace', traceId: trace('8'), spanId: spanId('b'), timestamp: at });
    await log({ body: 'other project', traceId: trace('7'), spanId: spanId('b'), timestamp: at, projectId: OTHER_PROJECT });
    await log({ body: 'whole trace', traceId: trace('7'), spanId: null, timestamp: at });

    expect(await telemetry().of(PROJECT, trace('7'), spanId('b'), 10)).toEqual([]);
  });
});
