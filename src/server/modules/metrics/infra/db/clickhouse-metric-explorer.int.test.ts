import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { metricRow, openTestTelemetryDatabase, type TestTelemetryDatabase } from '../../../../kernel/infra/db/telemetry-test-database.js';
import { ClickHouseMetricExplorer } from './clickhouse-metric-explorer.js';

const PROJECT = '3b4c5d6e-0000-4000-8000-000000000001';
const OTHER_PROJECT = '3b4c5d6e-0000-4000-8000-000000000002';
const SINCE = new Date('2026-12-08T10:00:00Z');
const at = (minutes: number) => new Date(SINCE.getTime() + minutes * 60_000);

let database: TestTelemetryDatabase;
let explorer: ClickHouseMetricExplorer;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('metric_explorer');
  explorer = new ClickHouseMetricExplorer(database.telemetry);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.truncate();
  await database.telemetry.insert('metrics', [
    metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(2), value: 0.5, attributes: { core: 1 } }),
    metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(1), value: 0.9 }),
    metricRow({ projectId: PROJECT, metricName: 'cpu', timestamp: at(-5), value: 7 }),
    metricRow({ projectId: PROJECT, metricName: 'requests', metricType: 'sum', timestamp: at(3), value: 12 }),
    metricRow({ projectId: OTHER_PROJECT, metricName: 'disk', timestamp: at(1), value: 1 }),
  ]);
});

describe('ClickHouseMetricExplorer', () => {
  it('sums up each metric seen since the moment, the latest seen first', async () => {
    expect(await explorer.list(PROJECT, SINCE, { limit: 10 })).toEqual([
      expect.objectContaining({ name: 'requests', type: 'sum', count: 1, lastValue: 12 }),
      expect.objectContaining({ name: 'cpu', type: 'gauge', count: 2, lastValue: 0.5, avgValue: 0.7, minValue: 0.5, maxValue: 0.9, lastSeen: at(2).toISOString() }),
    ]);
    expect((await explorer.list(PROJECT, SINCE, { type: 'sum', limit: 10 })).map((metric) => metric.name)).toEqual(['requests']);
  });

  it('gives the points of a metric oldest first', async () => {
    expect(await explorer.points(PROJECT, 'cpu', SINCE)).toEqual([
      { timestamp: at(1).toISOString(), value: 0.9, attributes: {} },
      { timestamp: at(2).toISOString(), value: 0.5, attributes: { core: 1 } },
    ]);
  });

  it('counts the metrics, points and types of the project', async () => {
    const stats = await explorer.stats(PROJECT, SINCE);
    expect(stats).toMatchObject({ uniqueMetrics: 2, totalDataPoints: 3 });
    expect([...stats.types].sort()).toEqual(['gauge', 'sum']);
    expect(await explorer.types(OTHER_PROJECT, SINCE)).toEqual([{ type: 'gauge', count: 1 }]);
  });
});
