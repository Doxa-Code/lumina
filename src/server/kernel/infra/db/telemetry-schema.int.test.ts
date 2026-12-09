import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { param, sql } from './clickhouse-sql.js';
import { TELEMETRY_MIGRATIONS, migrateTelemetryDatabase } from './telemetry-schema.js';
import { openTestTelemetryDatabase, type TestTelemetryDatabase, testTelemetryConfig } from './telemetry-test-database.js';

const PROJECT = '7a2e3c4d-0000-4000-8000-000000000001';
let database: TestTelemetryDatabase;

beforeAll(async () => {
  database = await openTestTelemetryDatabase('schema');
});

afterAll(async () => {
  await database.drop();
});

describe('telemetry schema', () => {
  it('applies each migration once: a second start finds nothing to do', async () => {
    const config = testTelemetryConfig('tracklime_test_schema');
    expect(config).not.toBeNull();

    expect(await migrateTelemetryDatabase(config!)).toEqual([]);
    const applied = await database.telemetry.rows<{ id: string }>(sql`SELECT id FROM telemetry_migrations ORDER BY id`);
    expect(applied.map((row) => row.id)).toEqual(TELEMETRY_MIGRATIONS.map((migration) => migration.id));
  });

  it('stores a span and reads it back with its moments in UTC and its attributes by path', async () => {
    await database.telemetry.insert('spans', [
      {
        project_id: PROJECT,
        trace_id: '1'.repeat(32),
        span_id: '1'.repeat(16),
        parent_span_id: '',
        service_name: 'shop',
        name: 'GET /orders',
        kind: 'SERVER',
        status_code: 'OK',
        start_time: '2026-12-09 10:00:00.250',
        end_time: '2026-12-09 10:00:00.400',
        duration_ms: 150,
        attributes: '{"order":{"id":7}}',
        attribute_values: { 'order.id': '7' },
      },
    ]);

    const [span] = await database.telemetry.rows<{ start_time: string; order_id: string; spans: number }>(sql`
      SELECT start_time, attribute_values['order.id'] AS order_id, count() OVER () AS spans
      FROM spans WHERE project_id = ${param.uuid(PROJECT)}`);

    expect(new Date(span!.start_time).toISOString()).toBe('2026-12-09T10:00:00.250Z');
    expect(span!.order_id).toBe('7');
    expect(span!.spans).toBe(1);
  });
});
