import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { logRow, metricRow, openTestTelemetryDatabase, spanRow, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseProjectTelemetry } from './clickhouse-project-telemetry.js';

const PROJECT = '9c4a5e6f-0000-4000-8000-000000000001';
const OTHER_PROJECT = '9c4a5e6f-0000-4000-8000-000000000002';
const AT = new Date('2026-12-08T10:00:00Z');

let database: TestTelemetryDatabase;
let projectTelemetry: ClickHouseProjectTelemetry;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('project_telemetry');
  projectTelemetry = new ClickHouseProjectTelemetry(database.telemetry);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
  for (const projectId of [PROJECT, OTHER_PROJECT]) {
    await database.telemetry.insert('spans', [
      spanRow({ projectId, traceId: 'a'.repeat(32), spanId: '1'.repeat(16), startTime: AT }),
      spanRow({ projectId, traceId: 'a'.repeat(32), spanId: '2'.repeat(16), startTime: AT }),
    ]);
    await database.telemetry.insert('logs', [logRow({ projectId, body: 'x', timestamp: AT })]);
  }
  await database.telemetry.insert('metrics', [metricRow({ projectId: PROJECT, metricName: 'm', timestamp: AT, value: 1 })]);
});

describe('ClickHouseProjectTelemetry', () => {
  it('counts the spans, logs and metrics the project keeps', async () => {
    expect(await projectTelemetry.counts(PROJECT)).toEqual({ traces: 2, logs: 1, metrics: 1 });
  });

  it('erases every span, log and metric of the project, and only of it', async () => {
    await projectTelemetry.erase(PROJECT);

    expect(await projectTelemetry.counts(PROJECT)).toEqual({ traces: 0, logs: 0, metrics: 0 });
    expect(await projectTelemetry.counts(OTHER_PROJECT)).toEqual({ traces: 2, logs: 1, metrics: 0 });
  });
});
