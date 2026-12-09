import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openTestTelemetryDatabase, spanRow, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseErrorOccurrences } from './clickhouse-error-occurrences.js';

const PROJECT = '6a1f0c3e-2b4d-4e5f-8a9b-0c1d2e3f4a5b';
const OTHER_PROJECT = '7b2a1d4f-3c5e-4f6a-9b0c-1d2e3f4a5b6c';

let database: TestTelemetryDatabase;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('errors');
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
});

describe('ClickHouseErrorOccurrences', () => {
  it('reads the error spans of the project since a time', async () => {
    let spanCount = 0;
    const span = (projectId: string, statusCode: string, startTime: string, events?: unknown) =>
      database.telemetry.insert('spans', [
        spanRow({ projectId, traceId: 't', spanId: `s${++spanCount}`, serviceName: 'checkout', name: 'POST /orders', statusCode, startTime: new Date(startTime), durationMs: 0, events }),
      ]);
    await span(PROJECT, 'ERROR', '2026-12-08T10:00:00Z', [{ name: 'exception', attributes: { 'exception.type': 'TypeError', 'exception.message': 'x is undefined' } }]);
    await span(PROJECT, 'ERROR', '2026-12-01T10:00:00Z');
    await span(PROJECT, 'OK', '2026-12-08T10:00:00Z');
    await span(OTHER_PROJECT, 'ERROR', '2026-12-08T10:00:00Z');
    const occurrences = new ClickHouseErrorOccurrences(database.telemetry);

    expect(await occurrences.of(PROJECT, new Date(0))).toHaveLength(2);
    expect(await occurrences.of(PROJECT, new Date('2026-12-07T00:00:00Z'))).toEqual([
      { serviceName: 'checkout', type: 'TypeError', message: 'x is undefined', occurredAt: new Date('2026-12-08T10:00:00Z') },
    ]);
  });
});

describe('ClickHouseErrorOccurrences, counted by identical ones', () => {
  it('counts in the database the same occurrences it reads one by one, whatever the span carries', async () => {
    let spanCount = 0;
    const span = (fields: { service?: string; name?: string; status?: string; message?: string | null; at: string; attributes?: unknown; events?: unknown; projectId?: string }) =>
      database.telemetry.insert('spans', [
        spanRow({
          projectId: fields.projectId ?? PROJECT,
          traceId: 't',
          spanId: `s${++spanCount}`,
          serviceName: fields.service ?? 'checkout',
          name: fields.name ?? 'POST /orders',
          statusCode: fields.status ?? 'ERROR',
          statusMessage: fields.message ?? null,
          startTime: new Date(fields.at),
          durationMs: 0,
          attributes: fields.attributes ?? {},
          events: fields.events ?? [],
        }),
      ]);
    const exception = (type: string, message: string) => ({ name: 'exception', attributes: { 'exception.type': type, 'exception.message': message } });
    await span({ at: '2026-12-08T10:00:00Z', attributes: { 'exception.type': 'DatabaseError', 'exception.message': 'deadlock' }, events: [exception('TypeError', 'x')] });
    await span({ at: '2026-12-08T11:00:00Z', attributes: { 'exception.type': 'DatabaseError', 'exception.message': 'deadlock' } });
    await span({ at: '2026-12-08T09:00:00Z', events: [{ name: 'log' }, exception('TypeError', 'x is undefined'), exception('RangeError', 'later')] });
    await span({ at: '2026-12-07T10:00:00Z', events: [{ name: 'exception', attributes: ['not', 'a', 'record'] }], message: 'order 7 failed' });
    await span({ at: '2026-12-07T12:00:00Z', message: 'order 7 failed' });
    await span({ at: '2026-12-06T10:00:00Z', message: '', name: 'GET /cart', service: '' });
    await span({ at: '2026-12-06T11:00:00Z', message: null, name: '', attributes: ['odd'], events: { not: 'a list' } });
    await span({ at: '2026-12-06T12:00:00Z', attributes: { 'exception.message': 42, 'exception.type': null } });
    await span({ at: '2026-12-08T10:00:00Z', status: 'OK', message: 'not an error' });
    await span({ at: '2026-12-08T10:00:00Z', projectId: OTHER_PROJECT, message: 'elsewhere' });
    const occurrences = new ClickHouseErrorOccurrences(database.telemetry);

    const expected = new Map<string, { serviceName: string; type: string; message: string; count: number; firstSeenAt: Date; lastSeenAt: Date }>();
    for (const { serviceName, type, message, occurredAt } of await occurrences.of(PROJECT, new Date(0))) {
      const key = JSON.stringify([serviceName, type, message]);
      const seen = expected.get(key);
      expected.set(key, {
        serviceName,
        type,
        message,
        count: (seen?.count ?? 0) + 1,
        firstSeenAt: seen && seen.firstSeenAt < occurredAt ? seen.firstSeenAt : occurredAt,
        lastSeenAt: seen && seen.lastSeenAt > occurredAt ? seen.lastSeenAt : occurredAt,
      });
    }
    const byWording = (one: { serviceName: string; type: string; message: string }) => `${one.serviceName}|${one.type}|${one.message}`;
    const sorted = <T extends { serviceName: string; type: string; message: string }>(list: T[]) => [...list].sort((a, b) => byWording(a).localeCompare(byWording(b)));

    const identical = await occurrences.identicalOf(PROJECT);

    expect(sorted(identical)).toEqual(sorted([...expected.values()]));
    expect(identical).toHaveLength(6);
    expect(identical.find((one) => one.type === 'TypeError')).toMatchObject({ message: 'x is undefined', count: 1 });
    expect(identical.find((one) => one.message === 'order 7 failed')).toMatchObject({ type: 'Error', count: 2 });
    expect(identical.find((one) => one.message === 'deadlock')).toEqual({
      serviceName: 'checkout',
      type: 'DatabaseError',
      message: 'deadlock',
      count: 2,
      firstSeenAt: new Date('2026-12-08T10:00:00Z'),
      lastSeenAt: new Date('2026-12-08T11:00:00Z'),
    });
  });
});
